-- My tiffin: private, self-tracked meal trackers.
--
-- Completely separate from the verified Meal Ledger: nothing here reads or writes meal_ledger or
-- meal_ledger_events, and no end date is stored (it is calculated by the app from these rows).
-- Only the student who owns a tracker can read or change it; owners and admins cannot see it.

-- ---------------------------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------------------------
create or replace function private.tracker_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (pg_catalog.now() at time zone 'Asia/Kolkata')::date;
$$;

revoke all on function private.tracker_today() from public, anon, authenticated;
grant execute on function private.tracker_today() to authenticated;

create or replace function private.is_current_user_student()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'student'
  );
$$;

revoke all on function private.is_current_user_student() from public, anon, authenticated;
grant execute on function private.is_current_user_student() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- tables
-- ---------------------------------------------------------------------------------------------
create table public.personal_trackers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  -- set when the student tracks a mess from the directory; null for a custom mess they typed in
  mess_id uuid references public.messes (id) on delete set null,
  mess_name text not null,
  service_type text not null default 'mess_dine_in',
  start_date date not null,
  plan_unit text not null default 'meals',
  plan_quantity integer not null,
  -- true: a skipped meal is given back, so the end date moves later; false: skipped meals are lost
  skips_extend_plan boolean not null default true,
  price_paid_minor integer,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_trackers_id_student_unique unique (id, student_id),
  constraint personal_trackers_name_check check (char_length(btrim(mess_name)) between 2 and 80),
  constraint personal_trackers_service_check check (service_type in ('mess_dine_in', 'tiffin_delivery')),
  constraint personal_trackers_unit_check check (plan_unit in ('meals', 'days', 'months')),
  constraint personal_trackers_quantity_check check (
    (plan_unit = 'meals' and plan_quantity between 1 and 2000)
    or (plan_unit = 'days' and plan_quantity between 1 and 400)
    or (plan_unit = 'months' and plan_quantity between 1 and 12)
  ),
  constraint personal_trackers_price_check check (price_paid_minor is null or price_paid_minor between 0 and 10000000),
  constraint personal_trackers_status_check check (status in ('active', 'ended'))
);

create index personal_trackers_student_status_idx on public.personal_trackers (student_id, status);

-- one row per meal the student takes: weekday 1 = Monday ... 7 = Sunday
create table public.personal_tracker_slots (
  tracker_id uuid not null,
  student_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner')),
  primary key (tracker_id, weekday, meal_type),
  -- the composite key makes it impossible to attach a row to somebody else's tracker
  constraint personal_tracker_slots_tracker_fk
    foreign key (tracker_id, student_id) references public.personal_trackers (id, student_id) on delete cascade
);

-- one row per "I'll be away" entry; meal_type null means every meal on those days
create table public.personal_tracker_away (
  id uuid primary key default gen_random_uuid(),
  tracker_id uuid not null,
  student_id uuid not null,
  from_date date not null,
  to_date date not null,
  meal_type text check (meal_type is null or meal_type in ('breakfast', 'lunch', 'dinner')),
  reason text check (reason is null or char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  constraint personal_tracker_away_range_check check (to_date >= from_date and to_date - from_date <= 365),
  constraint personal_tracker_away_tracker_fk
    foreign key (tracker_id, student_id) references public.personal_trackers (id, student_id) on delete cascade
);

create index personal_tracker_away_tracker_idx on public.personal_tracker_away (tracker_id, from_date);

-- ---------------------------------------------------------------------------------------------
-- rules enforced in the database (the screen can never be the only guard)
-- ---------------------------------------------------------------------------------------------
create or replace function private.personal_trackers_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date := private.tracker_today();
  v_active integer;
begin
  new.mess_name := btrim(new.mess_name);

  if tg_op = 'INSERT' or new.start_date is distinct from old.start_date then
    if new.start_date < v_today - 365 or new.start_date > v_today + 120 then
      raise exception 'The start date must be within the last year or the next 120 days.'
        using errcode = 'check_violation';
    end if;
  end if;

  -- RLS applies here, so only a mess the student is allowed to see can be linked
  if new.mess_id is not null
     and (tg_op = 'INSERT' or new.mess_id is distinct from old.mess_id)
     and not exists (select 1 from public.messes m where m.id = new.mess_id) then
    raise exception 'That mess is not available.' using errcode = 'check_violation';
  end if;

  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    perform pg_advisory_xact_lock(pg_catalog.hashtextextended('personal_trackers:' || new.student_id::text, 0));
    select count(*) into v_active
    from public.personal_trackers t
    where t.student_id = new.student_id and t.status = 'active' and t.id <> new.id;
    if v_active >= 5 then
      raise exception 'You can track up to 5 messes at once. End one to add another.'
        using errcode = 'check_violation';
    end if;
  end if;

  if tg_op = 'UPDATE' then
    new.updated_at := pg_catalog.now();
  end if;
  return new;
end;
$$;

create trigger personal_trackers_guard
  before insert or update on public.personal_trackers
  for each row execute function private.personal_trackers_guard();

create or replace function private.personal_tracker_away_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date := private.tracker_today();
  v_start date;
  v_status text;
  v_reason text;
  v_count integer;
begin
  select t.start_date, t.status into v_start, v_status
  from public.personal_trackers t
  where t.id = new.tracker_id and t.student_id = new.student_id;

  if not found then
    raise exception 'Tracker not found.' using errcode = 'foreign_key_violation';
  end if;
  if v_status <> 'active' then
    raise exception 'This tracker has ended.' using errcode = 'check_violation';
  end if;
  if new.from_date < v_start then
    raise exception 'Away days cannot start before the tracker start date.' using errcode = 'check_violation';
  end if;
  if new.to_date > v_today + 400 then
    raise exception 'That date is too far ahead.' using errcode = 'check_violation';
  end if;

  -- a reason is optional for one meal today or in the past (for example a forgotten meal),
  -- and compulsory for a future date or for more than one meal in one go
  v_reason := nullif(btrim(coalesce(new.reason, '')), '');
  if (new.from_date > v_today or new.to_date > new.from_date or new.meal_type is null)
     and (v_reason is null or char_length(v_reason) < 3) then
    raise exception 'Please add a short reason (at least 3 letters) for a future date or for more than one meal.'
      using errcode = 'check_violation';
  end if;
  new.reason := v_reason;

  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(pg_catalog.hashtextextended('personal_tracker_away:' || new.tracker_id::text, 0));
    select count(*) into v_count from public.personal_tracker_away a where a.tracker_id = new.tracker_id;
    if v_count >= 200 then
      raise exception 'This tracker already has 200 away entries. Delete old ones first.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger personal_tracker_away_guard
  before insert or update on public.personal_tracker_away
  for each row execute function private.personal_tracker_away_guard();

-- ---------------------------------------------------------------------------------------------
-- row level security: default deny, own rows only, students only for writes
-- ---------------------------------------------------------------------------------------------
alter table public.personal_trackers enable row level security;
alter table public.personal_tracker_slots enable row level security;
alter table public.personal_tracker_away enable row level security;

create policy personal_trackers_select_own on public.personal_trackers
  for select to authenticated
  using (student_id = (select auth.uid()));
create policy personal_trackers_insert_own on public.personal_trackers
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select private.is_current_user_student()));
create policy personal_trackers_update_own on public.personal_trackers
  for update to authenticated
  using (student_id = (select auth.uid()) and (select private.is_current_user_student()))
  with check (student_id = (select auth.uid()) and (select private.is_current_user_student()));
create policy personal_trackers_delete_own on public.personal_trackers
  for delete to authenticated
  using (student_id = (select auth.uid()) and (select private.is_current_user_student()));

create policy personal_tracker_slots_select_own on public.personal_tracker_slots
  for select to authenticated
  using (student_id = (select auth.uid()));
create policy personal_tracker_slots_insert_own on public.personal_tracker_slots
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select private.is_current_user_student()));
create policy personal_tracker_slots_delete_own on public.personal_tracker_slots
  for delete to authenticated
  using (student_id = (select auth.uid()) and (select private.is_current_user_student()));

create policy personal_tracker_away_select_own on public.personal_tracker_away
  for select to authenticated
  using (student_id = (select auth.uid()));
create policy personal_tracker_away_insert_own on public.personal_tracker_away
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select private.is_current_user_student()));
create policy personal_tracker_away_update_own on public.personal_tracker_away
  for update to authenticated
  using (student_id = (select auth.uid()) and (select private.is_current_user_student()))
  with check (student_id = (select auth.uid()) and (select private.is_current_user_student()));
create policy personal_tracker_away_delete_own on public.personal_tracker_away
  for delete to authenticated
  using (student_id = (select auth.uid()) and (select private.is_current_user_student()));

-- privileges: nothing for signed-out visitors; signed-in users get only what the app needs
revoke all on public.personal_trackers from public, anon, authenticated;
revoke all on public.personal_tracker_slots from public, anon, authenticated;
revoke all on public.personal_tracker_away from public, anon, authenticated;

grant select, insert, delete on public.personal_trackers to authenticated;
grant update (mess_name, service_type, start_date, plan_unit, plan_quantity, skips_extend_plan,
              price_paid_minor, status, updated_at) on public.personal_trackers to authenticated;
grant select, insert, delete on public.personal_tracker_slots to authenticated;
grant select, insert, delete on public.personal_tracker_away to authenticated;
grant update (from_date, to_date, meal_type, reason) on public.personal_tracker_away to authenticated;

-- ---------------------------------------------------------------------------------------------
-- create a tracker and its weekly meal slots in one step
-- ---------------------------------------------------------------------------------------------
create or replace function public.create_personal_tracker(
  p_mess_id uuid,
  p_mess_name text,
  p_service_type text,
  p_start_date date,
  p_plan_unit text,
  p_plan_quantity integer,
  p_skips_extend_plan boolean,
  p_price_paid_minor integer,
  p_slots jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_student uuid := (select auth.uid());
  v_id uuid;
  v_slot jsonb;
begin
  if v_student is null or not private.is_current_user_student() then
    raise exception 'Only students can track meals.' using errcode = '42501';
  end if;

  if p_slots is null or jsonb_typeof(p_slots) <> 'array'
     or jsonb_array_length(p_slots) not between 1 and 21 then
    raise exception 'Choose at least one meal you take.' using errcode = '22023';
  end if;

  insert into public.personal_trackers (
    student_id, mess_id, mess_name, service_type, start_date,
    plan_unit, plan_quantity, skips_extend_plan, price_paid_minor
  )
  values (
    v_student, p_mess_id, p_mess_name, p_service_type, p_start_date,
    p_plan_unit, p_plan_quantity, coalesce(p_skips_extend_plan, true), p_price_paid_minor
  )
  returning id into v_id;

  for v_slot in select value from jsonb_array_elements(p_slots) loop
    insert into public.personal_tracker_slots (tracker_id, student_id, weekday, meal_type)
    values (v_id, v_student, (v_slot ->> 'weekday')::smallint, v_slot ->> 'meal_type')
    on conflict do nothing;
  end loop;

  return v_id;
end;
$$;

revoke all on function public.create_personal_tracker(uuid, text, text, date, text, integer, boolean, integer, jsonb)
  from public, anon;
grant execute on function public.create_personal_tracker(uuid, text, text, date, text, integer, boolean, integer, jsonb)
  to authenticated;
