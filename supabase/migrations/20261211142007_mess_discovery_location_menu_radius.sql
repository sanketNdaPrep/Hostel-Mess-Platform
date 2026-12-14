begin;

-- Discovery radius in kilometers, stored on the mess listing.
alter table public.messes
  add column if not exists delivery_radius_km numeric(5,2) not null default 5.00;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'messes_delivery_radius_km_check'
      and conrelid = 'public.messes'::regclass
  ) then
    alter table public.messes
      add constraint messes_delivery_radius_km_check
      check (delivery_radius_km > 0 and delivery_radius_km <= 50);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'messes_coordinates_pair_check'
      and conrelid = 'public.messes'::regclass
  ) then
    alter table public.messes
      add constraint messes_coordinates_pair_check
      check ((latitude is null) = (longitude is null));
  end if;
end;
$$;

-- One row per mess, ISO weekday, and meal type.
create table if not exists public.mess_weekly_menu (
  mess_id uuid not null references public.messes(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner')),
  menu_items text[] not null default '{}'::text[]
    check (cardinality(menu_items) <= 25 and array_position(menu_items, '') is null),
  notes text check (notes is null or char_length(notes) <= 1000),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (mess_id, day_of_week, meal_type)
);

create index if not exists messes_city_status_idx
  on public.messes(city, status);

alter table public.mess_weekly_menu enable row level security;

revoke all on table public.mess_weekly_menu
  from public, anon, authenticated, service_role;
grant select on public.mess_weekly_menu to anon, authenticated;
grant insert, update, delete on public.mess_weekly_menu to authenticated;
grant select, insert, update, delete on public.mess_weekly_menu to service_role;

drop policy if exists mess_weekly_menu_select_approved_or_owner
  on public.mess_weekly_menu;
create policy mess_weekly_menu_select_approved_or_owner
  on public.mess_weekly_menu
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.messes m
      where m.id = mess_weekly_menu.mess_id
        and (m.status = 'approved' or m.owner_id = (select auth.uid()))
    )
  );

drop policy if exists mess_weekly_menu_insert_owner
  on public.mess_weekly_menu;
create policy mess_weekly_menu_insert_owner
  on public.mess_weekly_menu
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_weekly_menu.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );

drop policy if exists mess_weekly_menu_update_owner
  on public.mess_weekly_menu;
create policy mess_weekly_menu_update_owner
  on public.mess_weekly_menu
  for update to authenticated
  using (
    exists (
      select 1
      from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_weekly_menu.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  )
  with check (
    exists (
      select 1
      from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_weekly_menu.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );

drop policy if exists mess_weekly_menu_delete_owner
  on public.mess_weekly_menu;
create policy mess_weekly_menu_delete_owner
  on public.mess_weekly_menu
  for delete to authenticated
  using (
    exists (
      select 1
      from public.messes m
      join public.profiles p on p.id = m.owner_id
      where m.id = mess_weekly_menu.mess_id
        and m.owner_id = (select auth.uid())
        and p.role = 'mess_owner'
    )
  );

grant update (delivery_radius_km) on public.messes to authenticated;

drop trigger if exists mess_weekly_menu_set_updated_at
  on public.mess_weekly_menu;
create trigger mess_weekly_menu_set_updated_at
  before update on public.mess_weekly_menu
  for each row execute function private.set_updated_at();

comment on column public.messes.delivery_radius_km is
  'Maximum delivery distance from the mess coordinates, measured in kilometers.';
comment on table public.mess_weekly_menu is
  'Weekly menu by mess, ISO weekday (Monday=1 through Sunday=7), and meal type.';

commit;
