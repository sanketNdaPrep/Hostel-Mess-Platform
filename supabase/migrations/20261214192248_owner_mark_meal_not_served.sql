-- Task 5: owner "not served" action. Business rule (confirmed by the product owner):
-- "not served" means the MESS failed to serve the meal. The meal is credited back:
-- it is not consumed, so the dynamically calculated end date moves later.
-- Append-only: this only appends OWNER_MARKED_NOT_SERVED; history is never edited.

create or replace function private.mark_meal_not_served(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_subscription public.subscriptions%rowtype;
  v_allowed_meal_types text[];
  v_setting public.mess_meal_settings%rowtype;
  v_scheduled_event_id uuid;
  v_latest_event_type text;
  v_existing_event_id uuid;
  v_event_id uuid;
  v_idempotency_key uuid := coalesce(p_idempotency_key, pg_catalog.gen_random_uuid());
  v_today_ist date := (pg_catalog.clock_timestamp() at time zone 'Asia/Kolkata')::date;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTHENTICATION_REQUIRED';
  end if;

  if not exists (
    select 1 from public.profiles as p where p.id = v_user_id and p.role = 'mess_owner'
  ) then
    raise exception using errcode = '42501', message = 'MESS_OWNER_ROLE_REQUIRED';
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
  join public.messes as m on m.id = s.mess_id
  where s.id = p_subscription_id
    and m.owner_id = v_user_id
  for update of s;

  if not found then
    raise exception using errcode = '42501', message = 'SUBSCRIPTION_NOT_ACCESSIBLE';
  end if;

  select e.id
    into v_existing_event_id
  from public.meal_ledger_events as e
  where e.idempotency_key = v_idempotency_key;

  if found then
    if not exists (
      select 1
      from public.meal_ledger_events as e
      where e.id = v_existing_event_id
        and e.subscription_id = p_subscription_id
        and e.meal_date = p_meal_date
        and e.meal_type = p_meal_type
        and e.event_type = 'OWNER_MARKED_NOT_SERVED'
        and e.actor_id = v_user_id
    ) then
      raise exception using errcode = '23505', message = 'IDEMPOTENCY_KEY_ALREADY_USED';
    end if;

    return pg_catalog.jsonb_build_object('event_id', v_existing_event_id);
  end if;

  if v_subscription.status is distinct from 'active' then
    raise exception using errcode = '55000', message = 'SUBSCRIPTION_NOT_ACTIVE';
  end if;

  if p_meal_date > v_today_ist then
    raise exception using errcode = '22023', message = 'CANNOT_MARK_FUTURE_MEAL_NOT_SERVED';
  end if;

  v_allowed_meal_types := v_subscription.meal_types;
  if v_allowed_meal_types is null and v_subscription.plan_id is not null then
    select mp.meal_types into v_allowed_meal_types
    from public.mess_plans as mp
    where mp.id = v_subscription.plan_id;
  end if;

  if v_allowed_meal_types is null or not (p_meal_type = any(v_allowed_meal_types)) then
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
      pg_catalog.date_part('isodow', p_meal_date::timestamp)::smallint = any(v_setting.available_days)
    )
  then
    raise exception using errcode = '55000', message = 'MEAL_NOT_AVAILABLE_ON_DATE';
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

  -- The student already skipped this meal, so both sides agree and nothing is owed.
  if v_latest_event_type = 'STUDENT_PAUSED' then
    raise exception using errcode = '55000', message = 'MEAL_ALREADY_PAUSED_BY_STUDENT';
  end if;

  insert into public.meal_ledger_events (
    subscription_id, meal_date, meal_type, event_type,
    actor_id, related_event_id, idempotency_key, notes
  )
  values (
    p_subscription_id, p_meal_date, p_meal_type, 'OWNER_MARKED_NOT_SERVED',
    v_user_id, v_scheduled_event_id, v_idempotency_key,
    'Owner reported that the mess did not serve this meal. It is credited back to the student.'
  )
  returning id into v_event_id;

  return pg_catalog.jsonb_build_object('event_id', v_event_id);
end;
$function$;

revoke all on function private.mark_meal_not_served(uuid, date, text, uuid) from public, anon, authenticated;
grant execute on function private.mark_meal_not_served(uuid, date, text, uuid) to authenticated;

create or replace function public.mark_meal_not_served(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_idempotency_key uuid default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.mark_meal_not_served(p_subscription_id, p_meal_date, p_meal_type, p_idempotency_key);
$function$;

revoke all on function public.mark_meal_not_served(uuid, date, text, uuid) from public, anon, authenticated;
grant execute on function public.mark_meal_not_served(uuid, date, text, uuid) to authenticated;

comment on function public.mark_meal_not_served(uuid, date, text, uuid) is
  'Owner-only RPC. Appends OWNER_MARKED_NOT_SERVED (mess failed to serve): the meal is credited back and not consumed. Past or current meals only; finalized or student-paused slots are rejected.';

-- The slot generator must treat a not-served meal as credited, so a replacement slot is scheduled.
create or replace function private.generate_subscription_slots(
  p_subscription_id uuid,
  p_horizon_days integer default 14
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub record;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_time time := (now() at time zone 'Asia/Kolkata')::time;
  v_from date;
  v_to date;
  v_committed integer;
  v_budget integer;
  v_inserted integer := 0;
begin
  if p_horizon_days is null or p_horizon_days < 1 or p_horizon_days > 60 then
    raise exception 'INVALID_HORIZON' using errcode = '22023';
  end if;

  select s.id, s.mess_id, s.status, s.start_date, s.entitled_meals, s.meal_types
    into v_sub
    from public.subscriptions s
   where s.id = p_subscription_id
     for update;

  if not found or v_sub.status <> 'active'
     or v_sub.entitled_meals is null or v_sub.entitled_meals <= 0
     or v_sub.meal_types is null or cardinality(v_sub.meal_types) = 0 then
    return 0;
  end if;

  v_from := greatest(coalesce(v_sub.start_date, v_today), v_today);
  v_to := v_from + (p_horizon_days - 1);

  select count(*)::integer
    into v_committed
    from public.meal_ledger_events sl
   where sl.subscription_id = v_sub.id
     and sl.event_type = 'SCHEDULED'
     and coalesce((
           select e.event_type
             from public.meal_ledger_events e
            where e.related_event_id = sl.id
              and e.event_type in (
                'STUDENT_PAUSED', 'STUDENT_UNPAUSED', 'OWNER_MARKED_SERVED',
                'OWNER_MARKED_NOT_SERVED', 'DISPUTE_ADJUSTMENT'
              )
            order by e.event_no desc
            limit 1
         ), 'NONE') not in ('STUDENT_PAUSED', 'OWNER_MARKED_NOT_SERVED', 'DISPUTE_ADJUSTMENT');

  v_budget := v_sub.entitled_meals - v_committed;
  if v_budget <= 0 then
    return 0;
  end if;

  with candidates as (
    select d::date as meal_date, ms.meal_type
      from generate_series(v_from::timestamp, v_to::timestamp, interval '1 day') as d
      join public.mess_meal_settings ms
        on ms.mess_id = v_sub.mess_id
       and ms.is_available
       and ms.meal_type = any (v_sub.meal_types)
       and extract(isodow from d)::smallint = any (ms.available_days)
     where (d::date > v_today or v_time < coalesce(ms.service_end_time, ms.cutoff_time))
       and not exists (
             select 1
               from public.meal_ledger_events x
              where x.subscription_id = v_sub.id
                and x.meal_date = d::date
                and x.meal_type = ms.meal_type
                and x.event_type = 'SCHEDULED'
           )
     order by d::date,
              case ms.meal_type when 'breakfast' then 1 when 'lunch' then 2 else 3 end
     limit v_budget
  ), ins as (
    insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, notes)
    select v_sub.id, c.meal_date, c.meal_type, 'SCHEDULED', null, 'Auto-scheduled'
      from candidates c
    on conflict (subscription_id, meal_date, meal_type) where event_type = 'SCHEDULED' do nothing
    returning 1
  )
  select count(*)::integer into v_inserted from ins;

  return v_inserted;
end;
$$;

revoke all on function private.generate_subscription_slots(uuid, integer) from public, anon, authenticated, service_role;
