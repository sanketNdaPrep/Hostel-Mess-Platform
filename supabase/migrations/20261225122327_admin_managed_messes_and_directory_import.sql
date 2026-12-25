-- Admin-managed approved messes imported from the existing Ranchi directory.
-- Owner registrations continue to create owner-linked, pending messes through become_mess_owner.

alter table public.messes
  alter column owner_id drop not null;

alter table public.messes
  add column admin_managed boolean not null default false,
  add column directory_listing_id uuid references public.directory_listings(id) on delete set null;

alter table public.messes
  add constraint messes_management_owner_consistency
  check (
    (admin_managed = true and owner_id is null)
    or
    (admin_managed = false and owner_id is not null)
  );

create unique index messes_directory_listing_id_uidx
  on public.messes (directory_listing_id)
  where directory_listing_id is not null;

create or replace function private.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$function$;

revoke all on function private.is_current_user_admin() from public, anon;
grant execute on function private.is_current_user_admin() to authenticated;

create policy messes_select_admin_managed_admin
  on public.messes
  for select
  to authenticated
  using (
    admin_managed = true
    and (select private.is_current_user_admin())
  );

create policy messes_update_admin_managed_admin
  on public.messes
  for update
  to authenticated
  using (
    admin_managed = true
    and owner_id is null
    and (select private.is_current_user_admin())
  )
  with check (
    admin_managed = true
    and owner_id is null
    and (select private.is_current_user_admin())
  );

insert into public.messes (
  owner_id,
  name,
  description,
  location,
  address_line,
  city,
  state,
  postal_code,
  contact_phone,
  phone_number,
  food_type,
  status,
  admin_managed,
  directory_listing_id
)
select
  null,
  d.name,
  concat_ws(
    E'\n\n',
    nullif(btrim(d.food_details), ''),
    case when nullif(btrim(d.menu_details), '') is not null
      then 'Menu: ' || btrim(d.menu_details) end,
    case when nullif(btrim(d.timings), '') is not null
      then 'Listed hours: ' || btrim(d.timings) end,
    case when nullif(btrim(d.pricing_details), '') is not null
      then 'Pricing: ' || btrim(d.pricing_details) end,
    'Directory snapshot details; contact the provider to confirm current availability and terms.'
  ),
  coalesce(nullif(btrim(d.area), ''), nullif(btrim(d.zone), '')),
  nullif(btrim(d.address), ''),
  'Ranchi',
  'Jharkhand',
  substring(d.address from '([0-9]{6})\s*$'),
  case when nullif(btrim(d.phone), '') is not null
    then left(regexp_replace(split_part(d.phone, '/', 1), '[^0-9+]', '', 'g'), 20)
    else null end,
  case when nullif(btrim(d.phone), '') is not null
    then left(regexp_replace(split_part(d.phone, '/', 1), '[^0-9+]', '', 'g'), 20)
    else null end,
  case
    when lower(coalesce(d.food_details, '') || ' ' || coalesce(d.menu_details, ''))
      ~ '(veg\s*(and|&)\s*non.?veg|both\s+veg|veg\s*/\s*non.?veg)' then 'both'
    when lower(coalesce(d.food_details, '') || ' ' || coalesce(d.menu_details, ''))
      ~ '(pure\s+veg|vegetarian|veg only)' then 'veg'
    when lower(coalesce(d.food_details, '') || ' ' || coalesce(d.menu_details, ''))
      ~ 'non.?veg' then 'non_veg'
    else null
  end,
  'approved',
  true,
  d.id
from public.directory_listings d
where d.is_published = true
on conflict (directory_listing_id) where directory_listing_id is not null
do nothing;
