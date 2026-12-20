-- Step 7: a pending (manual UPI) payment can now end in two more ways besides activation.
--   rejected  the mess owner says the payment did not arrive; a short reason is required and the student can read it
--   cancelled the student withdraws the request before the owner confirms it
-- Both are only possible while the subscription is still `pending`, so no ledger history exists yet and nothing
-- in the append-only meal ledger is touched. Active subscriptions can not be cancelled or rejected here.
-- A student has one subscription row per mess (unique student_id + mess_id), so a rejected or cancelled row is
-- reused when the student subscribes again: create_pending_subscription turns it back into `pending`.

alter table public.subscriptions drop constraint subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check
  check (status = any (array['pending', 'active', 'paused', 'ended', 'rejected', 'cancelled']));

alter table public.subscriptions add column rejection_reason text;
alter table public.subscriptions add constraint subscriptions_rejection_reason_check
  check (rejection_reason is null or char_length(btrim(rejection_reason)) between 3 and 200);
alter table public.subscriptions add constraint subscriptions_rejected_needs_reason_check
  check (status is distinct from 'rejected' or rejection_reason is not null);

comment on column public.subscriptions.rejection_reason is
  'Owner-written reason (3 to 200 characters) shown to the student when a pending payment is rejected. Written only by private.reject_pending_subscription; cleared when the student subscribes again.';

-- ---------------------------------------------------------------- owner rejects
create or replace function private.reject_pending_subscription(
  p_subscription_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_subscription public.subscriptions%rowtype;
begin
  if v_owner_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = v_owner_id and profile.role = 'mess_owner'
  ) then
    raise exception 'MESS_OWNER_ROLE_REQUIRED' using errcode = '42501';
  end if;

  select subscription.*
    into v_subscription
  from public.subscriptions as subscription
  join public.messes as mess on mess.id = subscription.mess_id
  where subscription.id = p_subscription_id
    and mess.owner_id = v_owner_id
  for update of subscription;

  if not found then
    raise exception 'SUBSCRIPTION_NOT_ACCESSIBLE' using errcode = '42501';
  end if;

  -- Retrying a request that already went through is not an error.
  if v_subscription.status = 'rejected' then
    return v_subscription.id;
  end if;

  if v_reason is null or char_length(v_reason) < 3 or char_length(v_reason) > 200 then
    raise exception 'INVALID_REASON' using errcode = '22023';
  end if;

  if v_subscription.status is distinct from 'pending' then
    raise exception 'SUBSCRIPTION_NOT_PENDING' using errcode = 'P0001';
  end if;

  update public.subscriptions
  set status = 'rejected',
      rejection_reason = v_reason,
      updated_at = now()
  where id = v_subscription.id
    and status = 'pending';

  return v_subscription.id;
end;
$function$;

revoke all on function private.reject_pending_subscription(uuid, text) from public, anon, authenticated;
grant execute on function private.reject_pending_subscription(uuid, text) to authenticated;

create or replace function public.reject_pending_subscription(
  p_subscription_id uuid,
  p_reason text
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.reject_pending_subscription(p_subscription_id, p_reason);
$function$;

revoke all on function public.reject_pending_subscription(uuid, text) from public, anon, authenticated;
grant execute on function public.reject_pending_subscription(uuid, text) to authenticated;

comment on function public.reject_pending_subscription(uuid, text) is
  'Owner-only RPC. Rejects a still-pending payment request of the owner''s own mess with a required reason (3 to 200 characters). Active subscriptions can not be rejected.';

-- ---------------------------------------------------------------- student cancels
create or replace function private.cancel_pending_subscription(
  p_subscription_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_student_id uuid := (select auth.uid());
  v_subscription public.subscriptions%rowtype;
begin
  if v_student_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = v_student_id and profile.role = 'student'
  ) then
    raise exception 'STUDENT_ROLE_REQUIRED' using errcode = '42501';
  end if;

  select subscription.*
    into v_subscription
  from public.subscriptions as subscription
  where subscription.id = p_subscription_id
    and subscription.student_id = v_student_id
  for update of subscription;

  if not found then
    raise exception 'SUBSCRIPTION_NOT_ACCESSIBLE' using errcode = '42501';
  end if;

  if v_subscription.status = 'cancelled' then
    return v_subscription.id;
  end if;

  if v_subscription.status is distinct from 'pending' then
    raise exception 'SUBSCRIPTION_NOT_PENDING' using errcode = 'P0001';
  end if;

  update public.subscriptions
  set status = 'cancelled',
      rejection_reason = null,
      updated_at = now()
  where id = v_subscription.id
    and status = 'pending';

  return v_subscription.id;
end;
$function$;

revoke all on function private.cancel_pending_subscription(uuid) from public, anon, authenticated;
grant execute on function private.cancel_pending_subscription(uuid) to authenticated;

create or replace function public.cancel_pending_subscription(
  p_subscription_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $function$
  select private.cancel_pending_subscription(p_subscription_id);
$function$;

revoke all on function public.cancel_pending_subscription(uuid) from public, anon, authenticated;
grant execute on function public.cancel_pending_subscription(uuid) to authenticated;

comment on function public.cancel_pending_subscription(uuid) is
  'Student-only RPC. Withdraws the student''s own still-pending payment request. Active subscriptions can not be cancelled here.';

-- ---------------------------------------------------------------- subscribing again
-- Same function as before with two changes: a rejected or cancelled row no longer counts as an existing
-- relationship for the new-mess subscriber cap, and it is reused (turned back into `pending`) instead of
-- failing with SUBSCRIPTION_ALREADY_EXISTS.
create or replace function public.create_pending_subscription(p_plan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_student_id uuid := (select auth.uid());
  v_plan record;
  v_subscription_id uuid;
  v_review_count bigint;
  v_live_count bigint;
  c_trusted_after_reviews constant integer := 3;
  c_new_mess_live_cap constant integer := 5;
begin
  if v_student_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = v_student_id and profile.role = 'student'
  ) then
    raise exception 'STUDENT_ROLE_REQUIRED' using errcode = '42501';
  end if;

  select
    plan.id as plan_id, plan.mess_id, plan.name as plan_name,
    plan.billing_mode, plan.entitled_meals, plan.meal_types,
    plan.price_minor, plan.currency_code, mess.upi_id, mess.qr_code_url
  into v_plan
  from public.mess_plans as plan
  join public.messes as mess on mess.id = plan.mess_id
  where plan.id = p_plan_id and plan.is_active = true and mess.status = 'approved'
  for share of plan
  for update of mess;

  if not found then
    raise exception 'PLAN_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  if nullif(btrim(v_plan.upi_id), '') is null
     and nullif(btrim(v_plan.qr_code_url), '') is null then
    raise exception 'MESS_PAYMENT_NOT_CONFIGURED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.subscriptions s
    where s.student_id = v_student_id and s.mess_id = v_plan.mess_id
      and s.status is distinct from 'rejected' and s.status is distinct from 'cancelled'
  ) then
    select count(*) into v_review_count from public.reviews r where r.mess_id = v_plan.mess_id;
    if v_review_count < c_trusted_after_reviews then
      select count(*) into v_live_count
      from public.subscriptions s
      where s.mess_id = v_plan.mess_id
        and (s.status = 'active'
             or (s.status = 'pending' and s.created_at > now() - interval '7 days'));
      if v_live_count >= c_new_mess_live_cap then
        raise exception 'MESS_NEW_SUBSCRIBER_LIMIT' using errcode = 'P0001';
      end if;
    end if;
  end if;

  insert into public.subscriptions (
    student_id, mess_id, plan_id, plan_name, start_date, status,
    billing_mode, entitled_meals, price_minor, currency_code, meal_types
  )
  values (
    v_student_id, v_plan.mess_id, v_plan.plan_id, v_plan.plan_name,
    (now() at time zone 'Asia/Kolkata')::date, 'pending',
    v_plan.billing_mode, v_plan.entitled_meals, v_plan.price_minor,
    v_plan.currency_code, v_plan.meal_types
  )
  on conflict (student_id, mess_id) do nothing
  returning id into v_subscription_id;

  if v_subscription_id is not null then
    return v_subscription_id;
  end if;

  -- A rejected or cancelled request never became active, so it has no ledger history: reuse the row.
  -- created_at is reset so the owner's list and the 7-day pending window treat it as a fresh request.
  update public.subscriptions as subscription
  set plan_id = v_plan.plan_id,
      plan_name = v_plan.plan_name,
      start_date = (now() at time zone 'Asia/Kolkata')::date,
      status = 'pending',
      billing_mode = v_plan.billing_mode,
      entitled_meals = v_plan.entitled_meals,
      price_minor = v_plan.price_minor,
      currency_code = v_plan.currency_code,
      meal_types = v_plan.meal_types,
      rejection_reason = null,
      created_at = timezone('utc', now()),
      updated_at = now()
  where subscription.student_id = v_student_id
    and subscription.mess_id = v_plan.mess_id
    and subscription.status in ('rejected', 'cancelled')
  returning subscription.id into v_subscription_id;

  if v_subscription_id is not null then
    return v_subscription_id;
  end if;

  select subscription.id into v_subscription_id
  from public.subscriptions as subscription
  where subscription.student_id = v_student_id
    and subscription.mess_id = v_plan.mess_id
    and subscription.plan_id = v_plan.plan_id
    and subscription.status = 'pending';

  if v_subscription_id is not null then
    return v_subscription_id;
  end if;

  raise exception 'SUBSCRIPTION_ALREADY_EXISTS' using errcode = '23505';
end;
$function$;
