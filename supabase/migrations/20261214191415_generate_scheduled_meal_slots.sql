-- Task 4: automatic scheduled-slot generation for active subscriptions.
--
-- Slots are SCHEDULED events in the append-only meal_ledger_events stream.
-- Authenticated users have no INSERT grant on that table, so generation runs in
-- SECURITY DEFINER functions in the non-exposed `private` schema.
--
-- Rules:
--   * Rolling horizon (default 14 IST days) starting at max(start_date, today IST).
--   * Only meal types in subscriptions.meal_types that are available on that ISO weekday.
--   * Today's meal is skipped once its service window has ended (service_end_time,
--     falling back to cutoff_time).
--   * Cap: committed slots never exceed entitled_meals. A slot is "committed" unless its
--     latest state (same rule as lib/ledger/subscription.ts) is STUDENT_PAUSED or
--     DISPUTE_ADJUSTMENT. Unresolved past slots stay committed: the not-served / no-show
--     rule is undecided, so generation under-schedules rather than guessing.
--   * Idempotent: unique SCHEDULED slot index + ON CONFLICT DO NOTHING; the subscription
--     row is locked FOR UPDATE so concurrent runs serialise.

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
  v_now_ist timestamp := now() at time zone 'Asia/Kolkata';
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
              and e.event_type in ('STUDENT_PAUSED', 'STUDENT_UNPAUSED', 'OWNER_MARKED_SERVED', 'DISPUTE_ADJUSTMENT')
            order by e.event_no desc
            limit 1
         ), 'NONE') not in ('STUDENT_PAUSED', 'DISPUTE_ADJUSTMENT');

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

create or replace function private.top_up_active_subscription_slots(
  p_horizon_days integer default 14
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in
    select s.id from public.subscriptions s where s.status = 'active' order by s.created_at
  loop
    v_total := v_total + private.generate_subscription_slots(v_id, p_horizon_days);
  end loop;
  return v_total;
end;
$$;

create or replace function private.generate_slots_on_activation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.generate_subscription_slots(new.id);
  return null;
end;
$$;

revoke all on function private.generate_subscription_slots(uuid, integer) from public, anon, authenticated, service_role;
revoke all on function private.top_up_active_subscription_slots(integer) from public, anon, authenticated, service_role;
revoke all on function private.generate_slots_on_activation() from public, anon, authenticated, service_role;

comment on function private.generate_subscription_slots(uuid, integer) is
  'SECURITY DEFINER by design: appends SCHEDULED slots for one active subscription (rolling IST horizon, capped by entitled_meals). Not callable by API roles.';
comment on function private.top_up_active_subscription_slots(integer) is
  'SECURITY DEFINER by design: daily pg_cron top-up of slots for all active subscriptions. Not callable by API roles.';
comment on function private.generate_slots_on_activation() is
  'Trigger function: generates slots when a subscription becomes active.';

drop trigger if exists subscriptions_generate_slots_on_activation on public.subscriptions;
create trigger subscriptions_generate_slots_on_activation
  after update of status on public.subscriptions
  for each row
  when (new.status = 'active' and old.status is distinct from 'active')
  execute function private.generate_slots_on_activation();

-- Daily top-up at 00:00 IST (18:30 UTC; cron.timezone is GMT).
select cron.unschedule(jobid) from cron.job where jobname = 'hostel-mess-slot-top-up';
select cron.schedule(
  'hostel-mess-slot-top-up',
  '30 18 * * *',
  $cron$select private.top_up_active_subscription_slots(14)$cron$
);

-- Backfill: existing active subscriptions (idempotent; pre-seeded slots are never duplicated).
select private.top_up_active_subscription_slots(14);
