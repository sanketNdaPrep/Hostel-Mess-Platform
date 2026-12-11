begin;

revoke all on table public.profiles, public.messes, public.subscriptions, public.meal_ledger
from public, anon, authenticated;

alter table public.messes
  add column if not exists description text,
  add column if not exists address_line text,
  add column if not exists city text,
  add column if not exists state text,
  add column if not exists postal_code text,
  add column if not exists contact_phone text,
  add column if not exists latitude numeric(9,6),
  add column if not exists longitude numeric(9,6),
  add column if not exists updated_at timestamptz not null default now();

alter table public.messes
  add constraint messes_latitude_range_check check (latitude is null or latitude between -90 and 90),
  add constraint messes_longitude_range_check check (longitude is null or longitude between -180 and 180);

alter table public.subscriptions
  add column if not exists plan_id uuid,
  add column if not exists entitled_meals integer,
  add column if not exists price_minor bigint,
  add column if not exists currency_code text default 'INR',
  add column if not exists meal_types text[],
  add column if not exists updated_at timestamptz not null default now();

alter table public.subscriptions
  add constraint subscriptions_entitled_meals_positive_check check (entitled_meals is null or entitled_meals > 0),
  add constraint subscriptions_price_minor_nonnegative_check check (price_minor is null or price_minor >= 0),
  add constraint subscriptions_currency_code_check check (currency_code is null or currency_code ~ '^[A-Z]{3}$'),
  add constraint subscriptions_meal_types_check check (
    meal_types is null or (
      cardinality(meal_types) > 0
      and meal_types <@ array['breakfast','lunch','dinner']::text[]
    )
  );

create table public.mess_plans (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text,
  billing_mode text not null check (billing_mode in ('MEAL_COUNTER','DAY_WISE')),
  entitled_meals integer not null check (entitled_meals > 0),
  meal_types text[] not null default array['breakfast','lunch','dinner']::text[]
    check (cardinality(meal_types) > 0 and meal_types <@ array['breakfast','lunch','dinner']::text[]),
  price_minor bigint not null check (price_minor >= 0),
  currency_code text not null default 'INR' check (currency_code ~ '^[A-Z]{3}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mess_plans_mess_name_unique unique (mess_id, name)
);

alter table public.subscriptions
  add constraint subscriptions_plan_id_fkey
  foreign key (plan_id) references public.mess_plans(id) on delete set null;

create table public.mess_meal_settings (
  mess_id uuid not null references public.messes(id) on delete cascade,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner')),
  cutoff_time time not null,
  service_start_time time,
  service_end_time time,
  available_days smallint[] not null default array[1,2,3,4,5,6,7]::smallint[]
    check (cardinality(available_days) > 0 and available_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (mess_id, meal_type),
  check (service_start_time is null or service_end_time is null or service_end_time > service_start_time)
);

create table public.meal_ledger_events (
  event_no bigint generated always as identity unique,
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete restrict,
  meal_date date not null,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner')),
  event_type text not null check (event_type in (
    'SCHEDULED','STUDENT_PAUSED','OWNER_MARKED_SERVED',
    'OWNER_MARKED_NOT_SERVED','DISPUTE_OPENED','DISPUTE_ADJUSTMENT'
  )),
  actor_id uuid references public.profiles(id) on delete set null,
  related_event_id uuid references public.meal_ledger_events(id) on delete restrict,
  dispute_id uuid,
  idempotency_key uuid,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  check (event_type = 'SCHEDULED' or actor_id is not null),
  check (event_type not in ('DISPUTE_OPENED','DISPUTE_ADJUSTMENT') or dispute_id is not null),
  check (event_type <> 'DISPUTE_ADJUSTMENT' or related_event_id is not null)
);

create unique index meal_ledger_events_idempotency_key_uidx
  on public.meal_ledger_events(idempotency_key) where idempotency_key is not null;
create index meal_ledger_events_subscription_slot_idx
  on public.meal_ledger_events(subscription_id, meal_date, meal_type, event_no desc);
create index meal_ledger_events_actor_id_idx
  on public.meal_ledger_events(actor_id) where actor_id is not null;

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  ledger_event_id uuid not null references public.meal_ledger_events(id) on delete restrict,
  raised_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null check (char_length(trim(reason)) between 10 and 3000),
  status text not null default 'OPEN' check (status in ('OPEN','UNDER_REVIEW','RESOLVED','REJECTED')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  resolution_notes text check (resolution_notes is null or char_length(resolution_notes) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status in ('RESOLVED','REJECTED') and resolved_at is not null and resolved_by is not null)
    or (status in ('OPEN','UNDER_REVIEW') and resolved_at is null and resolved_by is null)
  )
);

alter table public.meal_ledger_events
  add constraint meal_ledger_events_dispute_id_fkey
  foreign key (dispute_id) references public.disputes(id) on delete restrict;

create unique index disputes_one_active_per_ledger_event_uidx
  on public.disputes(ledger_event_id) where status in ('OPEN','UNDER_REVIEW');
create index disputes_raised_by_idx on public.disputes(raised_by);
create index disputes_status_created_idx on public.disputes(status, created_at desc);

create index if not exists messes_owner_id_idx on public.messes(owner_id);
create index if not exists subscriptions_student_id_idx on public.subscriptions(student_id);
create index if not exists subscriptions_mess_id_idx on public.subscriptions(mess_id);
create index if not exists meal_ledger_marked_by_idx on public.meal_ledger(marked_by);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger messes_set_updated_at before update on public.messes
  for each row execute function private.set_updated_at();
create trigger subscriptions_set_updated_at before update on public.subscriptions
  for each row execute function private.set_updated_at();
create trigger mess_plans_set_updated_at before update on public.mess_plans
  for each row execute function private.set_updated_at();
create trigger mess_meal_settings_set_updated_at before update on public.mess_meal_settings
  for each row execute function private.set_updated_at();
create trigger disputes_set_updated_at before update on public.disputes
  for each row execute function private.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    ),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_create_profile on auth.users;
create trigger on_auth_user_created_create_profile
  after insert on auth.users for each row execute function public.handle_new_user();

insert into public.profiles (id, full_name, role)
select u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), '')
  ),
  'student'
from auth.users u
on conflict (id) do nothing;

create or replace function private.reject_ledger_event_mutation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'Meal ledger events are append-only; write a compensating event instead.'
    using errcode = '55000';
end;
$$;
revoke all on function private.reject_ledger_event_mutation() from public, anon, authenticated;

create trigger meal_ledger_events_no_update_delete
  before update or delete on public.meal_ledger_events
  for each row execute function private.reject_ledger_event_mutation();
create trigger meal_ledger_events_no_truncate
  before truncate on public.meal_ledger_events
  for each statement execute function private.reject_ledger_event_mutation();

alter table public.profiles enable row level security;
alter table public.messes enable row level security;
alter table public.subscriptions enable row level security;
alter table public.meal_ledger enable row level security;
alter table public.mess_plans enable row level security;
alter table public.mess_meal_settings enable row level security;
alter table public.meal_ledger_events enable row level security;
alter table public.disputes enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own_name on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Students can view own subscriptions" on public.subscriptions;
create policy subscriptions_select_participant on public.subscriptions
  for select to authenticated using (
    student_id = (select auth.uid())
    or exists (
      select 1 from public.messes m
      where m.id = subscriptions.mess_id and m.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Students can view own ledger" on public.meal_ledger;
create policy legacy_meal_ledger_select_participant on public.meal_ledger
  for select to authenticated using (
    exists (
      select 1 from public.subscriptions s
      join public.messes m on m.id = s.mess_id
      where s.id = meal_ledger.subscription_id
        and (s.student_id = (select auth.uid()) or m.owner_id = (select auth.uid()))
    )
  );

create policy messes_select_approved_or_owner on public.messes
  for select to anon, authenticated using (
    status = 'approved' or owner_id = (select auth.uid())
  );
create policy messes_insert_owner_pending on public.messes
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'mess_owner'
    )
  );
create policy messes_update_owner on public.messes
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'mess_owner'
    )
  )
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'mess_owner'
    )
  );

create policy mess_plans_select_active_or_owner on public.mess_plans
  for select to anon, authenticated using (
    (is_active and exists (
      select 1 from public.messes m where m.id = mess_plans.mess_id and m.status = 'approved'
    ))
    or exists (
      select 1 from public.messes m where m.id = mess_plans.mess_id and m.owner_id = (select auth.uid())
    )
  );
create policy mess_plans_insert_owner on public.mess_plans
  for insert to authenticated with check (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_plans.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );
create policy mess_plans_update_owner on public.mess_plans
  for update to authenticated
  using (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_plans.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  )
  with check (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_plans.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );

create policy mess_meal_settings_select_public_or_owner on public.mess_meal_settings
  for select to anon, authenticated using (
    exists (
      select 1 from public.messes m
      where m.id = mess_meal_settings.mess_id
        and (m.status = 'approved' or m.owner_id = (select auth.uid()))
    )
  );
create policy mess_meal_settings_insert_owner on public.mess_meal_settings
  for insert to authenticated with check (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_meal_settings.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );
create policy mess_meal_settings_update_owner on public.mess_meal_settings
  for update to authenticated
  using (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_meal_settings.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  )
  with check (
    exists (
      select 1 from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_meal_settings.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );

create policy meal_ledger_events_select_participant on public.meal_ledger_events
  for select to authenticated using (
    exists (
      select 1 from public.subscriptions s
      join public.messes m on m.id = s.mess_id
      where s.id = meal_ledger_events.subscription_id
        and (s.student_id = (select auth.uid()) or m.owner_id = (select auth.uid()))
    )
  );

create policy disputes_select_participant on public.disputes
  for select to authenticated using (
    exists (
      select 1
      from public.meal_ledger_events e
      join public.subscriptions s on s.id = e.subscription_id
      join public.messes m on m.id = s.mess_id
      where e.id = disputes.ledger_event_id
        and (s.student_id = (select auth.uid()) or m.owner_id = (select auth.uid()))
    )
  );
create policy disputes_insert_participant on public.disputes
  for insert to authenticated with check (
    raised_by = (select auth.uid())
    and status = 'OPEN'
    and resolved_by is null
    and resolved_at is null
    and exists (
      select 1
      from public.meal_ledger_events e
      join public.subscriptions s on s.id = e.subscription_id
      join public.messes m on m.id = s.mess_id
      where e.id = disputes.ledger_event_id
        and (s.student_id = (select auth.uid()) or m.owner_id = (select auth.uid()))
    )
  );

grant select on public.messes to anon, authenticated;
grant insert on public.messes to authenticated;
grant update (name, location, description, address_line, city, state, postal_code, contact_phone, latitude, longitude)
  on public.messes to authenticated;
grant select on public.profiles, public.subscriptions, public.meal_ledger to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.mess_plans, public.mess_meal_settings to anon, authenticated;
grant insert on public.mess_plans, public.mess_meal_settings to authenticated;
grant update (name, description, billing_mode, entitled_meals, meal_types, price_minor, currency_code, is_active)
  on public.mess_plans to authenticated;
grant update (cutoff_time, service_start_time, service_end_time, available_days, is_available)
  on public.mess_meal_settings to authenticated;
grant select on public.meal_ledger_events, public.disputes to authenticated;
grant insert on public.disputes to authenticated;
revoke update, delete, truncate on public.meal_ledger_events from service_role, anon, authenticated, public;
grant select, insert on public.meal_ledger_events to service_role;
grant select, insert on public.disputes to service_role;

revoke all on function public.rls_auto_enable() from public, anon, authenticated;

comment on table public.meal_ledger is
  'Legacy meal-slot table retained for compatibility. New application features must write immutable records to meal_ledger_events.';
comment on table public.meal_ledger_events is
  'Canonical append-only Meal Ledger event stream. Correct history by appending a new event, never by mutating an existing event.';
comment on table public.disputes is
  'Persistent dispute records linked to immutable Meal Ledger events. Resolution must append a DISPUTE_ADJUSTMENT event.';
comment on column public.subscriptions.entitled_meals is
  'Snapshot of total included meal slots purchased. No subscription end_date is stored; expiry is derived from meal ledger activity.';

commit;