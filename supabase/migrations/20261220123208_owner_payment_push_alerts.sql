-- Step 8: owners can receive browser push alerts when a student sends a payment request.
-- A browser push endpoint still belongs to the browser: the same table and the same validated
-- function now accept a student or a mess owner. Alerts are queued by a trigger and delivered by
-- the owner-payment-alerts Edge Function (same Vault secrets as the meal reminders).

create or replace function private.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_expiration_time timestamptz
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and p.role in ('student', 'mess_owner')
  ) then
    raise exception 'STUDENT_OR_OWNER_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if p_endpoint is null or p_endpoint !~* '^https://' or char_length(p_endpoint) > 2048 then
    raise exception 'INVALID_PUSH_SUBSCRIPTION' using errcode = '22023';
  end if;
  if p_p256dh is null or char_length(p_p256dh) not between 20 and 256
     or p_auth is null or char_length(p_auth) not between 8 and 128 then
    raise exception 'INVALID_PUSH_SUBSCRIPTION' using errcode = '22023';
  end if;

  -- Move the endpoint away from any previous owner on this browser.
  delete from public.push_subscriptions
  where endpoint = p_endpoint
    and student_id <> v_uid;

  insert into public.push_subscriptions (student_id, endpoint, p256dh, auth, expiration_time, updated_at)
  values (v_uid, p_endpoint, p_p256dh, p_auth, p_expiration_time, now())
  on conflict (endpoint) do update
    set student_id = excluded.student_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        expiration_time = excluded.expiration_time,
        updated_at = now();

  return true;
end;
$$;

comment on function private.save_push_subscription(text, text, text, timestamptz) is
  'SECURITY DEFINER by design: reassigns a browser push endpoint to the signed-in student or mess owner (shared devices). Self-authorizes (auth.uid() must be a student or mess_owner) and validates inputs. Called only through public.save_push_subscription. The column push_subscriptions.student_id holds the user id of either role.';

-- Recipients for one payment request: only the push endpoints of the mess owner who owns the
-- mess of that still-pending subscription. Service role only (called by the Edge Function).
create or replace function public.get_owner_payment_alert_recipients(p_subscription_id uuid)
returns table (
  push_subscription_id uuid,
  endpoint text,
  p256dh text,
  auth_key text,
  mess_name text,
  plan_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select push.id, push.endpoint, push.p256dh, push.auth, m.name, s.plan_name
  from public.subscriptions s
  join public.messes m on m.id = s.mess_id
  join public.profiles owner_profile
    on owner_profile.id = m.owner_id and owner_profile.role = 'mess_owner'
  join public.push_subscriptions push on push.student_id = m.owner_id
  where s.id = p_subscription_id
    and s.status = 'pending'
    and (push.expiration_time is null or push.expiration_time > now());
$$;

revoke all on function public.get_owner_payment_alert_recipients(uuid) from public, anon, authenticated;
grant execute on function public.get_owner_payment_alert_recipients(uuid) to service_role;

-- Queue the alert. pg_net sends the request after the transaction commits (a rolled-back
-- request is never sent). Any failure is only a warning: a payment request must never fail
-- because an alert could not be queued.
create or replace function private.notify_owner_of_payment_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://grrwawuqospxsulwiavy.supabase.co/functions/v1/owner-payment-alerts',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'meal_reminder_cron_secret')
      ),
      body := jsonb_build_object('subscription_id', new.id),
      timeout_milliseconds := 10000
    );
  exception when others then
    raise warning 'owner payment alert could not be queued: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function private.notify_owner_of_payment_request() from public, anon, authenticated;

drop trigger if exists subscriptions_notify_owner_on_insert on public.subscriptions;
create trigger subscriptions_notify_owner_on_insert
  after insert on public.subscriptions
  for each row
  when (new.status = 'pending')
  execute function private.notify_owner_of_payment_request();

drop trigger if exists subscriptions_notify_owner_on_pending on public.subscriptions;
create trigger subscriptions_notify_owner_on_pending
  after update of status on public.subscriptions
  for each row
  when (new.status = 'pending' and old.status is distinct from new.status)
  execute function private.notify_owner_of_payment_request();
