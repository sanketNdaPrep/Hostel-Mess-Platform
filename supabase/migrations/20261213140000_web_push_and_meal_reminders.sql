-- Phase 20: browser push subscriptions and five-minute Supabase Cron reminders.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_student_idx
  on public.push_subscriptions (student_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subscriptions_select_own on public.push_subscriptions;
create policy push_subscriptions_select_own
  on public.push_subscriptions for select to authenticated
  using (student_id = (select auth.uid()));

drop policy if exists push_subscriptions_insert_own on public.push_subscriptions;
create policy push_subscriptions_insert_own
  on public.push_subscriptions for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'student')
  );

drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
create policy push_subscriptions_update_own
  on public.push_subscriptions for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own
  on public.push_subscriptions for delete to authenticated
  using (student_id = (select auth.uid()));

create table if not exists public.meal_reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  ledger_event_id uuid not null references public.meal_ledger_events(id) on delete cascade,
  push_subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  status text not null default 'processing' check (status in ('processing', 'sent', 'failed')),
  attempts integer not null default 1 check (attempts > 0),
  attempted_at timestamptz not null default now(),
  sent_at timestamptz,
  error_message text,
  constraint meal_reminder_deliveries_event_subscription_key unique (ledger_event_id, push_subscription_id)
);

alter table public.meal_reminder_deliveries enable row level security;
-- No client policies: only the service role and privileged functions can access delivery records.

create or replace function public.validate_meal_reminder_cron_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'meal_reminder_cron_secret'
      and decrypted_secret = p_secret
  );
$$;

create or replace function public.get_meal_reminder_vapid_private_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = 'meal_reminder_vapid_private_key_v2'
  limit 1;
$$;

create or replace function public.get_due_meal_reminder_recipients(
  p_meal_date date,
  p_current_time time,
  p_window_minutes integer default 10
)
returns table (
  ledger_event_id uuid,
  student_id uuid,
  meal_type text,
  cutoff_time time,
  push_subscription_id uuid,
  endpoint text,
  p256dh text,
  auth_key text,
  mess_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    scheduled.id,
    s.student_id,
    scheduled.meal_type,
    setting.cutoff_time,
    push.id,
    push.endpoint,
    push.p256dh,
    push.auth,
    m.name
  from public.meal_ledger_events scheduled
  join public.subscriptions s on s.id = scheduled.subscription_id
  join public.mess_meal_settings setting
    on setting.mess_id = s.mess_id and setting.meal_type = scheduled.meal_type
  join public.messes m on m.id = s.mess_id
  join public.push_subscriptions push on push.student_id = s.student_id
  left join lateral (
    select child.event_type
    from public.meal_ledger_events child
    where child.related_event_id = scheduled.id
    order by child.event_no desc
    limit 1
  ) latest on true
  where scheduled.event_type = 'SCHEDULED'
    and scheduled.meal_date = p_meal_date
    and s.status = 'active'
    and setting.is_available = true
    and setting.cutoff_time is not null
    and (setting.cutoff_time - interval '2 hours') <= p_current_time
    and (setting.cutoff_time - interval '2 hours') > p_current_time - make_interval(mins => greatest(1, least(coalesce(p_window_minutes, 10), 30)))
    and coalesce(latest.event_type, 'SCHEDULED') in ('SCHEDULED', 'STUDENT_UNPAUSED')
    and (push.expiration_time is null or push.expiration_time > now());
$$;

create or replace function public.claim_meal_reminder_delivery(
  p_ledger_event_id uuid,
  p_push_subscription_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare delivery_id uuid;
begin
  insert into public.meal_reminder_deliveries (
    ledger_event_id, push_subscription_id, status, attempts, attempted_at, error_message
  ) values (
    p_ledger_event_id, p_push_subscription_id, 'processing', 1, now(), null
  )
  on conflict (ledger_event_id, push_subscription_id)
  do update set
    status = 'processing',
    attempts = meal_reminder_deliveries.attempts + 1,
    attempted_at = now(),
    error_message = null
  where meal_reminder_deliveries.status = 'failed'
     or (
       meal_reminder_deliveries.status = 'processing'
       and meal_reminder_deliveries.attempted_at < now() - interval '15 minutes'
     )
  returning id into delivery_id;
  return delivery_id;
end;
$$;

create or replace function public.mark_meal_reminder_delivery(
  p_delivery_id uuid,
  p_success boolean,
  p_error text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.meal_reminder_deliveries
  set status = case when p_success then 'sent' else 'failed' end,
      sent_at = case when p_success then now() else null end,
      error_message = case when p_success then null else left(coalesce(p_error, 'Push delivery failed'), 1000) end
  where id = p_delivery_id;
  return found;
end;
$$;

revoke all on function public.validate_meal_reminder_cron_secret(text) from public, anon, authenticated;
revoke all on function public.get_meal_reminder_vapid_private_key() from public, anon, authenticated;
revoke all on function public.get_due_meal_reminder_recipients(date, time, integer) from public, anon, authenticated;
revoke all on function public.claim_meal_reminder_delivery(uuid, uuid) from public, anon, authenticated;
revoke all on function public.mark_meal_reminder_delivery(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.validate_meal_reminder_cron_secret(text) to service_role;
grant execute on function public.get_meal_reminder_vapid_private_key() to service_role;
grant execute on function public.get_due_meal_reminder_recipients(date, time, integer) to service_role;
grant execute on function public.claim_meal_reminder_delivery(uuid, uuid) to service_role;
grant execute on function public.mark_meal_reminder_delivery(uuid, boolean, text) to service_role;

select cron.unschedule(jobid)
from cron.job
where jobname = 'hostel-mess-meal-reminders';

select cron.schedule(
  'hostel-mess-meal-reminders',
  '*/5 * * * *',
  $cron$
    select net.http_post(
      url := 'https://grrwawuqospxsulwiavy.supabase.co/functions/v1/meal-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'meal_reminder_cron_secret')
      ),
      body := jsonb_build_object('triggered_at', now()),
      timeout_milliseconds := 10000
    ) as request_id;
  $cron$
);
