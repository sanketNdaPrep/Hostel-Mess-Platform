-- Run after navinpramanik098@gmail.com has registered and verified the account.
-- The script fails safely unless exactly one matching Auth user and profile exist.
DO $$
DECLARE
  target_email text := 'navinpramanik098@gmail.com';
  updated_rows integer;
BEGIN
  IF target_email = 'REPLACE_WITH_ADMIN_EMAIL' THEN
    RAISE EXCEPTION 'Set target_email to the exact administrator email before running this script.';
  END IF;

  UPDATE public.profiles AS p
  SET role = 'admin',
      updated_at = now()
  FROM auth.users AS u
  WHERE p.id = u.id
    AND lower(u.email) = lower(target_email);

  GET DIAGNOSTICS updated_rows = ROW_COUNT;

  IF updated_rows <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one matching profile for %, updated % rows.', target_email, updated_rows;
  END IF;
END;
$$;
