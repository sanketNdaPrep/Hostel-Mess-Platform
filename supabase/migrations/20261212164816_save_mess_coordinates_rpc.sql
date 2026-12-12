begin;

create or replace function public.save_mess_coordinates(
  p_mess_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  affected_rows integer;
begin
  if (select auth.uid()) is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if p_latitude is null or p_latitude < -90 or p_latitude > 90
     or p_longitude is null or p_longitude < -180 or p_longitude > 180 then
    raise exception 'INVALID_MESS_COORDINATES' using errcode = '22023';
  end if;

  update public.messes
  set latitude = p_latitude,
      longitude = p_longitude
  where id = p_mess_id
    and owner_id = (select auth.uid());

  get diagnostics affected_rows = row_count;
  return affected_rows = 1;
end;
$$;

revoke all on function public.save_mess_coordinates(uuid, double precision, double precision)
  from public, anon, authenticated;
grant execute on function public.save_mess_coordinates(uuid, double precision, double precision)
  to authenticated;

comment on function public.save_mess_coordinates(uuid, double precision, double precision) is
  'Allows a verified mess owner to update coordinates for their own listing; RLS and invoker privileges remain enforced.';

commit;
