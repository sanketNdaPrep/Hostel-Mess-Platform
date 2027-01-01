-- Profile details: optional personal information for a student or a mess owner.
--
-- Deliberately a separate table, not extra columns on public.profiles: the profiles policy lets an owner read
-- the rows of their own active/pending students, so a phone number stored there could reach the owner.
-- Here the only reader is the person themselves: no owner, student, admin or signed-out policy exists.
-- (Pictures come in a later step and add their own column and grants.)

create table public.profile_details (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text,
  bio text,
  hostel_name text,
  city text,
  area text,
  food_preference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A blank box is stored as null by the app; the database refuses empty or padded text.
  constraint profile_details_phone_check
    check (phone is null or phone ~ '^\+?[0-9]{10,15}$'),
  constraint profile_details_bio_check
    check (bio is null or (bio = btrim(bio) and char_length(bio) between 1 and 300)),
  constraint profile_details_hostel_name_check
    check (hostel_name is null or (hostel_name = btrim(hostel_name) and char_length(hostel_name) between 2 and 100)),
  constraint profile_details_city_check
    check (city is null or (city = btrim(city) and char_length(city) between 2 and 60)),
  constraint profile_details_area_check
    check (area is null or (area = btrim(area) and char_length(area) between 2 and 80)),
  constraint profile_details_food_preference_check
    check (food_preference is null or food_preference in ('veg', 'non_veg', 'eggetarian', 'no_preference'))
);

comment on table public.profile_details is
  'Private optional details of one account (phone, bio, hostel, city, food preference). Readable and writable only by the account itself.';

alter table public.profile_details enable row level security;

revoke all on table public.profile_details from public, anon, authenticated;
grant select on table public.profile_details to authenticated;
grant insert (user_id, phone, bio, hostel_name, city, area, food_preference) on table public.profile_details to authenticated;
grant update (phone, bio, hostel_name, city, area, food_preference) on table public.profile_details to authenticated;

create policy profile_details_select_own on public.profile_details
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy profile_details_insert_own on public.profile_details
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy profile_details_update_own on public.profile_details
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create trigger profile_details_set_updated_at before update on public.profile_details
  for each row execute function private.set_updated_at();
