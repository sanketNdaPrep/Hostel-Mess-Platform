begin;

-- PostGIS uses the extensions schema in this Supabase project.
create extension if not exists postgis with schema extensions;
grant usage on schema extensions to anon, authenticated;

-- Keep the existing human-readable location text intact. This geography
-- column is the indexed spatial point used exclusively for geo queries.
alter table public.messes
  add column if not exists location_geog extensions.geography(point, 4326);

create or replace function private.sync_mess_location_geog()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.latitude is null or new.longitude is null then
    new.location_geog := null;
  else
    new.location_geog :=
      extensions.st_setsrid(
        extensions.st_makepoint(new.longitude::double precision, new.latitude::double precision),
        4326
      )::extensions.geography;
  end if;
  return new;
end;
$$;

drop trigger if exists messes_sync_location_geog on public.messes;
create trigger messes_sync_location_geog
before insert or update of latitude, longitude
on public.messes
for each row
execute function private.sync_mess_location_geog();

-- Backfill any existing coordinate pairs without changing their values.
update public.messes
set latitude = latitude
where latitude is not null and longitude is not null;

create index if not exists messes_location_geog_gist_idx
  on public.messes using gist (location_geog);

-- Owners can maintain only their own coordinate pair; the existing RLS
-- owner policy continues to enforce row ownership.
grant update (latitude, longitude) on public.messes to authenticated;

create or replace function public.nearby_messes(
  lat double precision,
  lng double precision,
  radius double precision
)
returns table (
  id uuid,
  name text,
  description text,
  location text,
  address_line text,
  city text,
  state text,
  food_type text,
  cover_image_url text,
  created_at timestamptz,
  upi_id text,
  phone_number text,
  qr_code_url text,
  distance_km double precision
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  student_point extensions.geography;
begin
  if lat is null or lat < -90 or lat > 90
     or lng is null or lng < -180 or lng > 180
     or radius is null or radius <= 0 or radius > 50 then
    raise exception 'INVALID_NEARBY_SEARCH_ARGUMENTS'
      using errcode = '22023';
  end if;

  student_point :=
    extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography;

  return query
  select
    m.id,
    m.name,
    m.description,
    m.location,
    m.address_line,
    m.city,
    m.state,
    m.food_type,
    m.cover_image_url,
    m.created_at,
    m.upi_id,
    m.phone_number,
    m.qr_code_url,
    (extensions.st_distance(m.location_geog, student_point) / 1000.0)::double precision
  from public.messes as m
  where m.status = 'approved'
    and m.location_geog is not null
    and extensions.st_dwithin(
      m.location_geog,
      student_point,
      least(radius, m.delivery_radius_km::double precision) * 1000.0
    )
  order by extensions.st_distance(m.location_geog, student_point) asc;
end;
$$;

revoke all on function public.nearby_messes(double precision, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.nearby_messes(double precision, double precision, double precision)
  to anon, authenticated;

comment on column public.messes.location_geog is
  'PostGIS geography point (WGS84) maintained from latitude and longitude; used for indexed nearby discovery.';
comment on function public.nearby_messes(double precision, double precision, double precision) is
  'Returns approved messes within the requested radius in kilometers and within each mess delivery radius. Results obey messes RLS.';

commit;
