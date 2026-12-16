-- Owners have no column UPDATE privilege on messes.upi_id / phone_number / qr_code_url (by design:
-- those columns may only change through a vetted function). The previous SECURITY INVOKER function
-- therefore failed for every owner with "permission denied for table messes".
-- Pattern (same as mark_meal_served): private SECURITY DEFINER function does the checked write,
-- the public SECURITY INVOKER wrapper is the only thing the API can call.

create or replace function private.save_mess_payment_details(
  p_mess_id uuid,
  p_upi_id text,
  p_phone_number text,
  p_qr_code_url text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_rows integer;
begin
  if v_uid is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  -- Only a verified mess owner may write payment details.
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.role = 'mess_owner') then
    return false;
  end if;

  if p_upi_id is null or p_upi_id !~ '^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$' or char_length(p_upi_id) not between 3 and 255 then
    raise exception 'INVALID_UPI_ID' using errcode = '22023';
  end if;
  if p_phone_number is null or char_length(btrim(p_phone_number)) not between 7 and 20 then
    raise exception 'INVALID_PHONE_NUMBER' using errcode = '22023';
  end if;
  if p_qr_code_url is not null and (p_qr_code_url !~* '^https://' or char_length(p_qr_code_url) > 2048) then
    raise exception 'INVALID_QR_URL' using errcode = '22023';
  end if;

  update public.messes
  set upi_id = p_upi_id,
      phone_number = btrim(p_phone_number),
      qr_code_url = p_qr_code_url
  where id = p_mess_id
    and owner_id = v_uid;
  get diagnostics v_rows = row_count;

  return v_rows = 1;
end;
$$;

revoke all on function private.save_mess_payment_details(uuid, text, text, text) from public, anon;
grant execute on function private.save_mess_payment_details(uuid, text, text, text) to authenticated;

create or replace function public.save_mess_payment_details(
  p_mess_id uuid,
  p_upi_id text,
  p_phone_number text,
  p_qr_code_url text
) returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.save_mess_payment_details(p_mess_id, p_upi_id, p_phone_number, p_qr_code_url);
$$;

revoke all on function public.save_mess_payment_details(uuid, text, text, text) from public, anon;
grant execute on function public.save_mess_payment_details(uuid, text, text, text) to authenticated;

comment on function private.save_mess_payment_details(uuid, text, text, text) is
  'SECURITY DEFINER by design: owners cannot update payment columns directly. Self-authorizes (auth.uid() must be a mess_owner who owns the mess) and validates inputs. Called only through public.save_mess_payment_details.';
