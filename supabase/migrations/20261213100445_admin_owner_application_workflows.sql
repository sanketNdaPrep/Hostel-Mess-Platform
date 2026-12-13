CREATE OR REPLACE FUNCTION public.admin_list_pending_owner_applications()
RETURNS TABLE (
  application_id uuid,
  user_id uuid,
  email text,
  mess_name text,
  phone_number text,
  upi_id text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_role text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT p.role
  INTO current_role
  FROM public.profiles AS p
  WHERE p.id = (SELECT auth.uid());

  IF current_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'ADMIN_ROLE_REQUIRED';
  END IF;

  RETURN QUERY
  SELECT oa.id, oa.user_id, u.email::text, oa.mess_name,
         oa.phone_number, oa.upi_id, oa.created_at
  FROM public.owner_applications AS oa
  INNER JOIN auth.users AS u ON u.id = oa.user_id
  WHERE oa.status = 'pending'
  ORDER BY oa.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_pending_owner_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_pending_owner_applications() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_approve_owner_application(
  p_user_id uuid,
  p_application_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_role text;
  target_role text;
  application_row public.owner_applications%ROWTYPE;
  created_mess_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT p.role INTO current_role
  FROM public.profiles AS p
  WHERE p.id = (SELECT auth.uid());

  IF current_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'ADMIN_ROLE_REQUIRED';
  END IF;

  SELECT oa.* INTO application_row
  FROM public.owner_applications AS oa
  WHERE oa.id = p_application_id
    AND oa.user_id = p_user_id
    AND oa.status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PENDING_APPLICATION_NOT_FOUND';
  END IF;

  SELECT p.role INTO target_role
  FROM public.profiles AS p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF target_role IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'APPLICANT_MUST_BE_STUDENT';
  END IF;

  UPDATE public.profiles
  SET role = 'mess_owner', updated_at = now()
  WHERE id = p_user_id;

  INSERT INTO public.messes (owner_id, name, status, phone_number, upi_id)
  VALUES (p_user_id, application_row.mess_name, 'pending',
          application_row.phone_number, application_row.upi_id)
  RETURNING id INTO created_mess_id;

  UPDATE public.owner_applications
  SET status = 'approved'
  WHERE id = p_application_id
    AND user_id = p_user_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPLICATION_STATUS_UPDATE_FAILED';
  END IF;

  RETURN created_mess_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_approve_owner_application(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_owner_application(uuid, uuid) TO authenticated;
