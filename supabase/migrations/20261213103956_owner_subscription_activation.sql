-- Owner approval for manual UPI subscriptions.
-- Pending students are visible only to the owner of the mess they requested.
DROP POLICY IF EXISTS profiles_select_own_or_active_mess_students ON public.profiles;

CREATE POLICY profiles_select_own_or_subscribed_mess_students
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = (SELECT auth.uid())
  OR (
    role = 'student'
    AND EXISTS (
      SELECT 1
      FROM public.subscriptions AS subscription
      JOIN public.messes AS mess ON mess.id = subscription.mess_id
      WHERE subscription.student_id = profiles.id
        AND subscription.status IN ('pending', 'active')
        AND mess.owner_id = (SELECT auth.uid())
    )
  )
);

CREATE OR REPLACE FUNCTION public.activate_pending_subscription(
  p_subscription_id uuid,
  p_student_id uuid,
  p_plan_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid := (SELECT auth.uid());
  v_subscription public.subscriptions%ROWTYPE;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS profile
    WHERE profile.id = v_owner_id
      AND profile.role = 'mess_owner'
  ) THEN
    RAISE EXCEPTION 'MESS_OWNER_ROLE_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT subscription.*
  INTO v_subscription
  FROM public.subscriptions AS subscription
  JOIN public.messes AS mess ON mess.id = subscription.mess_id
  WHERE subscription.id = p_subscription_id
    AND subscription.student_id = p_student_id
    AND subscription.plan_id = p_plan_id
    AND mess.owner_id = v_owner_id
  FOR UPDATE OF subscription;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_ACCESSIBLE' USING ERRCODE = '42501';
  END IF;

  -- A repeated approval is safe and does not create duplicate ledger events.
  IF v_subscription.status = 'active' THEN
    RETURN v_subscription.id;
  END IF;

  IF v_subscription.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_PENDING' USING ERRCODE = 'P0001';
  END IF;

  -- Start the subscription on the day payment is verified, not when the
  -- student first submitted the payment request.
  UPDATE public.subscriptions
  SET status = 'active',
      start_date = (now() AT TIME ZONE 'Asia/Kolkata')::date,
      updated_at = now()
  WHERE id = v_subscription.id
    AND status = 'pending';

  RETURN v_subscription.id;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) IS
  'Activates a pending subscription only for the authenticated mess_owner who owns its mess. Does not create meal ledger slots; slot generation is a separate workflow.';
