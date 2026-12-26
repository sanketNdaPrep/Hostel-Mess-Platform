-- No-show rule (approved by the project owner).
-- A meal that is not paused and not marked "not served" counts as eaten once the
-- window closes: 00:00 IST on meal_date + 3 (48 hours after the meal day ends).
-- Inside the window the student can raise a "I was not served" dispute. Nothing in the
-- ledger is edited: the system appends AUTO_SETTLED_CONSUMED, and an admin resolution
-- appends a correction that is linked to the SCHEDULED slot.

-- 1. New system event type. It has no human actor.
alter table public.meal_ledger_events
  drop constraint meal_ledger_events_event_type_check;
alter table public.meal_ledger_events
  add constraint meal_ledger_events_event_type_check
  check (event_type = any (array[
    'SCHEDULED', 'STUDENT_PAUSED', 'STUDENT_UNPAUSED', 'OWNER_MARKED_SERVED',
    'OWNER_MARKED_NOT_SERVED', 'DISPUTE_OPENED', 'DISPUTE_ADJUSTMENT',
    'AUTO_SETTLED_CONSUMED'
  ]));

alter table public.meal_ledger_events
  drop constraint meal_ledger_events_check;
alter table public.meal_ledger_events
  add constraint meal_ledger_events_check
  check (event_type in ('SCHEDULED', 'AUTO_SETTLED_CONSUMED') or actor_id is not null);

-- 2. The single definition of the window (server time, IST).
create or replace function private.no_show_window_closes_at(p_meal_date date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select ((p_meal_date + 3)::timestamp at time zone 'Asia/Kolkata');
$$;
revoke all on function private.no_show_window_closes_at(date) from public, anon, authenticated;

-- 3. Nightly settlement of meals nobody marked. Cron only; never callable from the API.
create or replace function private.settle_unmarked_meals()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_cutoff_date date := (pg_catalog.clock_timestamp() at time zone 'Asia/Kolkata')::date - 3;
begin
  with due as (
    select sl.id, sl.subscription_id, sl.meal_date, sl.meal_type
      from public.meal_ledger_events as sl
     where sl.event_type = 'SCHEDULED'
       and sl.meal_date <= v_cutoff_date
       and pg_catalog.clock_timestamp() >= private.no_show_window_closes_at(sl.meal_date)
       and coalesce((
             select e.event_type
               from public.meal_ledger_events as e
              where e.related_event_id = sl.id
              order by e.event_no desc
              limit 1
           ), 'NONE') in ('NONE', 'STUDENT_UNPAUSED')
  ), ins as (
    insert into public.meal_ledger_events (
      subscription_id, meal_date, meal_type, event_type, actor_id,
      related_event_id, idempotency_key, notes
    )
    select d.subscription_id, d.meal_date, d.meal_type, 'AUTO_SETTLED_CONSUMED', null,
           d.id, pg_catalog.md5('auto-settle:' || d.id::text)::uuid,
           'Nobody marked this meal and the 48-hour window passed, so it counts as eaten.'
      from due as d
    on conflict do nothing
    returning 1
  )
  select count(*)::integer into v_count from ins;

  return v_count;
end;
$$;
revoke all on function private.settle_unmarked_meals() from public, anon, authenticated, service_role;

select cron.schedule(
  'hostel-mess-settle-unmarked',
  '45 18 * * *',
  $cron$select private.settle_unmarked_meals()$cron$
);

-- 4. Student raises "I was not served" inside the window.
create or replace function private.raise_not_served_dispute(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_subscription public.subscriptions%rowtype;
  v_setting public.mess_meal_settings%rowtype;
  v_slot_id uuid;
  v_latest text;
  v_dispute_id uuid;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTHENTICATION_REQUIRED';
  end if;

  if not exists (select 1 from public.profiles as p where p.id = v_user_id and p.role = 'student') then
    raise exception using errcode = '42501', message = 'STUDENT_ROLE_REQUIRED';
  end if;

  if p_subscription_id is null or p_meal_date is null
     or p_meal_type is null or p_meal_type not in ('breakfast', 'lunch', 'dinner') then
    raise exception using errcode = '22023', message = 'INVALID_MEAL_SLOT';
  end if;

  if pg_catalog.char_length(v_reason) < 3 or pg_catalog.char_length(v_reason) > 500 then
    raise exception using errcode = '22023', message = 'INVALID_REASON';
  end if;

  select s.* into v_subscription
    from public.subscriptions as s
   where s.id = p_subscription_id and s.student_id = v_user_id
     for update;

  if not found then
    raise exception using errcode = '42501', message = 'SUBSCRIPTION_NOT_ACCESSIBLE';
  end if;

  if v_subscription.status not in ('active', 'paused', 'ended') then
    raise exception using errcode = '55000', message = 'SUBSCRIPTION_NOT_CONFIRMED';
  end if;

  select ms.* into v_setting
    from public.mess_meal_settings as ms
   where ms.mess_id = v_subscription.mess_id and ms.meal_type = p_meal_type;

  if not found then
    raise exception using errcode = '55000', message = 'MEAL_NOT_AVAILABLE_ON_DATE';
  end if;

  select e.id into v_slot_id
    from public.meal_ledger_events as e
   where e.subscription_id = p_subscription_id
     and e.meal_date = p_meal_date
     and e.meal_type = p_meal_type
     and e.event_type = 'SCHEDULED';

  if not found then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_NOT_SCHEDULED';
  end if;

  -- The meal must be over before it can be reported as not served.
  if v_now < ((p_meal_date + coalesce(v_setting.service_end_time, v_setting.cutoff_time))::timestamp
              at time zone 'Asia/Kolkata') then
    raise exception using errcode = '55000', message = 'MEAL_NOT_OVER_YET';
  end if;

  if v_now >= private.no_show_window_closes_at(p_meal_date) then
    raise exception using errcode = 'P0001', message = 'NOT_SERVED_WINDOW_CLOSED';
  end if;

  select e.event_type into v_latest
    from public.meal_ledger_events as e
   where e.related_event_id = v_slot_id
   order by e.event_no desc
   limit 1;

  -- A retry returns the dispute that already exists.
  if v_latest = 'DISPUTE_OPENED' then
    select d.id into v_dispute_id
      from public.disputes as d
     where d.ledger_event_id = v_slot_id and d.raised_by = v_user_id and d.status = 'OPEN'
     order by d.created_at desc
     limit 1;
    if v_dispute_id is not null then
      return pg_catalog.jsonb_build_object('dispute_id', v_dispute_id, 'already_open', true);
    end if;
  end if;

  if v_latest in (
    'OWNER_MARKED_NOT_SERVED', 'DISPUTE_OPENED', 'DISPUTE_ADJUSTMENT', 'AUTO_SETTLED_CONSUMED'
  ) then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_ALREADY_FINALIZED';
  end if;

  if v_latest = 'STUDENT_PAUSED' then
    raise exception using errcode = '55000', message = 'MEAL_WAS_PAUSED_BY_STUDENT';
  end if;

  insert into public.disputes (ledger_event_id, raised_by, reason, status)
  values (v_slot_id, v_user_id, v_reason, 'OPEN')
  returning id into v_dispute_id;

  insert into public.meal_ledger_events (
    subscription_id, meal_date, meal_type, event_type, actor_id,
    related_event_id, dispute_id, notes
  )
  values (
    p_subscription_id, p_meal_date, p_meal_type, 'DISPUTE_OPENED', v_user_id,
    v_slot_id, v_dispute_id, 'The student reported that this meal was not served.'
  );

  return pg_catalog.jsonb_build_object('dispute_id', v_dispute_id, 'already_open', false);
end;
$$;
revoke all on function private.raise_not_served_dispute(uuid, date, text, text) from public, anon, authenticated;
grant execute on function private.raise_not_served_dispute(uuid, date, text, text) to authenticated;

create or replace function public.raise_not_served_dispute(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_reason text
)
returns jsonb
language sql
set search_path = ''
as $$
  select private.raise_not_served_dispute(p_subscription_id, p_meal_date, p_meal_type, p_reason);
$$;
revoke all on function public.raise_not_served_dispute(uuid, date, text, text) from public, anon, authenticated;
grant execute on function public.raise_not_served_dispute(uuid, date, text, text) to authenticated;

comment on function public.raise_not_served_dispute(uuid, date, text, text) is
  'Student reports a meal as not served inside the 48-hour window; opens a dispute and appends DISPUTE_OPENED.';

-- 5. A settled meal is final: owners can no longer mark it served or not served.
do $$
declare
  v_name text;
  v_def text;
  v_new text;
begin
  foreach v_name in array array[
    'private.mark_meal_served(uuid,date,text,uuid)',
    'private.mark_meal_not_served(uuid,date,text,uuid)'
  ] loop
    v_def := pg_get_functiondef(v_name::regprocedure);
    v_new := replace(
      v_def,
      E'''DISPUTE_ADJUSTMENT''\n  ) then',
      E'''DISPUTE_ADJUSTMENT'',\n    ''AUTO_SETTLED_CONSUMED''\n  ) then'
    );
    if v_new = v_def then
      raise exception 'FINALIZED_LIST_NOT_FOUND in %', v_name;
    end if;
    execute v_new;
  end loop;
end $$;

-- 6. Admin resolutions append the correction to the SCHEDULED slot, so the slot's latest
-- state changes. (Before, an owner-served-after-pause dispute linked the correction to the
-- served event and the slot never changed.) History is still only appended.
create or replace function public.admin_resolve_dispute_for_student(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role text;
  dispute_row public.disputes%rowtype;
  original_event public.meal_ledger_events%rowtype;
  v_slot_id uuid;
  adjustment_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into v_caller_role from public.profiles p where p.id = (select auth.uid());
  if v_caller_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
  select * into dispute_row from public.disputes where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;

  select e.id into v_slot_id
    from public.meal_ledger_events e
   where e.subscription_id = original_event.subscription_id
     and e.meal_date = original_event.meal_date
     and e.meal_type = original_event.meal_type
     and e.event_type = 'SCHEDULED';

  insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, related_event_id, dispute_id, notes)
  values (original_event.subscription_id, original_event.meal_date, original_event.meal_type, 'DISPUTE_ADJUSTMENT', (select auth.uid()), coalesce(v_slot_id, original_event.id), dispute_row.id, 'ADMIN_RESOLUTION: CREDIT_MEAL_TO_STUDENT')
  returning id into adjustment_id;

  update public.disputes set status='RESOLVED', resolved_by=(select auth.uid()), resolved_at=now(),
    resolution_notes='Resolved in favour of student; meal entitlement credited by ledger adjustment.', updated_at=now()
  where id=dispute_row.id and status='OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return adjustment_id;
end;
$$;

create or replace function public.admin_resolve_dispute_for_owner(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role text;
  dispute_row public.disputes%rowtype;
  original_event public.meal_ledger_events%rowtype;
  v_slot_id uuid;
  served_event_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into v_caller_role from public.profiles p where p.id = (select auth.uid());
  if v_caller_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
  select * into dispute_row from public.disputes where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;

  select e.id into v_slot_id
    from public.meal_ledger_events e
   where e.subscription_id = original_event.subscription_id
     and e.meal_date = original_event.meal_date
     and e.meal_type = original_event.meal_type
     and e.event_type = 'SCHEDULED';

  insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, related_event_id, dispute_id, notes)
  values (original_event.subscription_id, original_event.meal_date, original_event.meal_type, 'OWNER_MARKED_SERVED', (select auth.uid()), coalesce(v_slot_id, original_event.id), dispute_row.id, 'ADMIN_RESOLUTION: CONFIRMED_SERVED_FOR_OWNER')
  returning id into served_event_id;

  update public.disputes set status='RESOLVED', resolved_by=(select auth.uid()), resolved_at=now(),
    resolution_notes='Resolved in favour of mess owner; served status confirmed by ledger event.', updated_at=now()
  where id=dispute_row.id and status='OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return served_event_id;
end;
$$;
