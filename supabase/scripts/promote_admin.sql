-- Replace the placeholder with the exact email address of the intended administrator.
-- Run this once in the Supabase SQL Editor. It fails safely if the placeholder is unchanged
-- or if no matching profile exists.
DO $$
DECLARE
  target_email text := 'REPLACE_WITH_ADMIN_EMAIL';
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
