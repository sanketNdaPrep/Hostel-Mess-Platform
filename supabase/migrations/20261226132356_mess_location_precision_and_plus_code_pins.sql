-- How trustworthy a map pin is. NULL with coordinates = pinned by the owner (treated as exact).
alter table public.messes
  add column location_precision text
  constraint messes_location_precision_check check (location_precision in ('exact', 'approximate'));

comment on column public.messes.location_precision is
  'exact = decoded from a Google plus code (about 14 m) or pinned by the owner; approximate = geocoded from the written address. NULL when there are no coordinates (or an owner pin).';

-- Signed-out visitors may see the label (authenticated already has table-level SELECT).
grant select (location_precision) on public.messes to anon;

-- An owner who moves the pin through the API replaces an imported estimate: clear the label.
-- Migrations and server-side imports (no signed-in user) set both columns together and are not affected.
create or replace function private.reset_location_precision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
     and (new.latitude is distinct from old.latitude or new.longitude is distinct from old.longitude)
     and new.location_precision is not distinct from old.location_precision then
    new.location_precision := null;
  end if;
  return new;
end $$;

revoke all on function private.reset_location_precision() from public, anon, authenticated;

create trigger messes_reset_location_precision
  before update on public.messes
  for each row execute function private.reset_location_precision();

-- The 13 listings whose address carries a Google plus code (decoded offline, reference point central Ranchi).
do $pins$
declare v_n int;
begin
  with pins(source_number, lat, lng) as (values
    (9, 23.374137, 85.319172), (11, 23.378763, 85.315141), (55, 23.375487, 85.319609),
    (56, 23.375612, 85.319453), (58, 23.368362, 85.324641), (67, 23.396037, 85.381547),
    (72, 23.350562, 85.298109), (81, 23.324638, 85.314391), (87, 23.329462, 85.308016),
    (101, 23.369637, 85.350922), (117, 23.369412, 85.329859), (121, 23.264437, 85.307563),
    (122, 23.318663, 85.286641)
  )
  update public.messes m
     set latitude = p.lat, longitude = p.lng, location_precision = 'exact'
    from public.directory_listings d, pins p
   where m.directory_listing_id = d.id and d.source_number = p.source_number and m.admin_managed;
  get diagnostics v_n = row_count;
  if v_n <> 13 then raise exception 'PLUS_CODE_PINS_UPDATED_% (expected 13)', v_n; end if;
end $pins$;
