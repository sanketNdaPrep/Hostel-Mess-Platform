-- Phase 4: append-only student meal pause toggle.
-- The legacy public.meal_ledger table remains read-only for compatibility.
-- All new meal state is appended to meal_ledger_events.

begin;

alter table public.meal_ledger_events
  drop constraint if exists meal_ledger_events_event_type_check,
  add constraint meal_ledger_events_event_type_check
    check (event_type in (
      'SCHEDULED',
      'STUDENT_PAUSED',
      'STUDENT_UNPAUSED',
      'OWNER_MARKED_SERVED',
      'OWNER_MARKED_NOT_SERVED',
      'DISPUTE_OPENED',
      'DISPUTE_ADJUSTMENT'
    ));

alter table public.meal_ledger_events
  drop constraint if exists meal_ledger_events_student_unpaused_link_check,
  add constraint meal_ledger_events_student_unpaused_link_check
    check (event_type <> 'STUDENT_UNPAUSED' or related_event_id is not null);

create unique index if not exists meal_ledger_events_one_scheduled_slot_uidx
  on public.meal_ledger_events (subscription_id, meal_date, meal_type)
  where event_type = 'SCHEDULED';

create or replace function public.toggle_meal_pause(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_idempotency_key uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_subscription public.subscriptions%rowtype;
  v_setting public.mess_meal_settings%rowtype;
  v_allowed_meal_types text[];
  v_scheduled_event_id uuid;
  v_latest_event_type text;
  v_existing_event_id uuid;
  v_target_event_type text;
  v_event_id uuid;
  v_now timestamptz;
  v_cutoff_at timestamptz;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTHENTICATION_REQUIRED';
  end if;

  if p_subscription_id is null
    or p_meal_date is null
    or p_meal_type is null
    or p_meal_type not in ('breakfast', 'lunch', 'dinner')
  then
    raise exception using errcode = '22023', message = 'INVALID_MEAL_SLOT';
  end if;

  select s.*
    into v_subscription
  from public.subscriptions as s
  where s.id = p_subscription_id
    and s.student_id = v_user_id
  for update;

  if not found then
    raise exception using errcode = '42501', message = 'SUBSCRIPTION_NOT_ACCESSIBLE';
  end if;

  if v_subscription.status is distinct from 'active' then
    raise exception using errcode = '55000', message = 'SUBSCRIPTION_NOT_ACTIVE';
  end if;

  if p_meal_date < v_subscription.start_date then
    raise exception using errcode = '22023', message = 'MEAL_DATE_BEFORE_SUBSCRIPTION';
  end if;

  if not exists (
    select 1
    from public.profiles as p
    where p.id = v_user_id
      and p.role = 'student'
  ) then
    raise exception using errcode = '42501', message = 'STUDENT_ROLE_REQUIRED';
  end if;

  v_allowed_meal_types := v_subscription.meal_types;

  if v_allowed_meal_types is null and v_subscription.plan_id is not null then
    select mp.meal_types
      into v_allowed_meal_types
    from public.mess_plans as mp
    where mp.id = v_subscription.plan_id;
  end if;

  if v_allowed_meal_types is null
    or not (p_meal_type = any(v_allowed_meal_types))
  then
    raise exception using errcode = '22023', message = 'MEAL_NOT_INCLUDED_IN_SUBSCRIPTION';
  end if;

  select settings.*
    into v_setting
  from public.mess_meal_settings as settings
  where settings.mess_id = v_subscription.mess_id
    and settings.meal_type = p_meal_type;

  if not found
    or not v_setting.is_available
    or not (
      pg_catalog.date_part('isodow', p_meal_date::timestamp)::smallint
      = any(v_setting.available_days)
    )
  then
    raise exception using errcode = '55000', message = 'MEAL_NOT_AVAILABLE_ON_DATE';
  end if;

  -- Evaluate the cutoff only after the subscription row lock is acquired.
  -- This prevents a request waiting on another action from using stale time.
  v_now := pg_catalog.clock_timestamp();
  v_cutoff_at := (p_meal_date + v_setting.cutoff_time) at time zone 'Asia/Kolkata';

  if v_now >= v_cutoff_at then
    raise exception using errcode = 'P0001', message = 'MEAL_CUTOFF_PASSED';
  end if;

  select e.id
    into v_scheduled_event_id
  from public.meal_ledger_events as e
  where e.subscription_id = p_subscription_id
    and e.meal_date = p_meal_date
    and e.meal_type = p_meal_type
    and e.event_type = 'SCHEDULED';

  if not found then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_NOT_SCHEDULED';
  end if;

  if p_idempotency_key is not null then
    select e.id
      into v_existing_event_id
    from public.meal_ledger_events as e
    where e.idempotency_key = p_idempotency_key;

    if found then
      if not exists (
        select 1
        from public.meal_ledger_events as e
        where e.id = v_existing_event_id
          and e.subscription_id = p_subscription_id
          and e.meal_date = p_meal_date
          and e.meal_type = p_meal_type
          and e.actor_id = v_user_id
      ) then
        raise exception using errcode = '23505', message = 'IDEMPOTENCY_KEY_ALREADY_USED';
      end if;

      return v_existing_event_id;
    end if;
  end if;

  select e.event_type
    into v_latest_event_type
  from public.meal_ledger_events as e
  where e.related_event_id = v_scheduled_event_id
  order by e.event_no desc
  limit 1;

  if v_latest_event_type in (
    'OWNER_MARKED_SERVED',
    'OWNER_MARKED_NOT_SERVED',
    'DISPUTE_OPENED',
    'DISPUTE_ADJUSTMENT'
  ) then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_ALREADY_FINALIZED';
  end if;

  if v_latest_event_type = 'STUDENT_PAUSED' then
    v_target_event_type := 'STUDENT_UNPAUSED';
  else
    v_target_event_type := 'STUDENT_PAUSED';
  end if;

  insert into public.meal_ledger_events (
    subscription_id,
    meal_date,
    meal_type,
    event_type,
    actor_id,
    related_event_id,
    idempotency_key
  )
  values (
    p_subscription_id,
    p_meal_date,
    p_meal_type,
    v_target_event_type,
    v_user_id,
    v_scheduled_event_id,
    p_idempotency_key
  )
  returning id into v_event_id;

  return v_event_id;
end;
$$;

revoke all on function public.toggle_meal_pause(uuid, date, text, uuid)
  from public, anon, authenticated;
grant execute on function public.toggle_meal_pause(uuid, date, text, uuid)
  to authenticated;

commit;
