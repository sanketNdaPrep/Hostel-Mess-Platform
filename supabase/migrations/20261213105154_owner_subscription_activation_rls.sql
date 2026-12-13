-- Keep subscription activation under the authenticated role and enforce it with RLS.
-- Owners can only transition pending subscriptions belonging to their own mess to active.
GRANT UPDATE (status, updated_at) ON public.subscriptions TO authenticated;

DROP POLICY IF EXISTS subscriptions_owner_activate_pending ON public.subscriptions;
CREATE POLICY subscriptions_owner_activate_pending
ON public.subscriptions
FOR UPDATE
TO authenticated
USING (
  status = 'pending'
  AND EXISTS (
    SELECT 1
    FROM public.messes AS mess
    JOIN public.profiles AS owner_profile ON owner_profile.id = mess.owner_id
    WHERE mess.id = subscriptions.mess_id
      AND mess.owner_id = (SELECT auth.uid())
      AND owner_profile.role = 'mess_owner'
  )
)
WITH CHECK (
  status = 'active'
  AND EXISTS (
    SELECT 1
    FROM public.messes AS mess
    JOIN public.profiles AS owner_profile ON owner_profile.id = mess.owner_id
    WHERE mess.id = subscriptions.mess_id
      AND mess.owner_id = (SELECT auth.uid())
      AND owner_profile.role = 'mess_owner'
  )
);

-- Start the plan on the day the owner verifies payment. This trigger sets the
-- date server-side while authenticated users are not granted direct start_date updates.
CREATE OR REPLACE FUNCTION public.set_subscription_start_date_on_activation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'active' THEN
    NEW.start_date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_subscription_start_date_on_activation ON public.subscriptions;
CREATE TRIGGER set_subscription_start_date_on_activation
BEFORE UPDATE OF status ON public.subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.set_subscription_start_date_on_activation();

REVOKE ALL ON FUNCTION public.set_subscription_start_date_on_activation() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.activate_pending_subscription(
  p_subscription_id uuid,
  p_student_id uuid,
  p_plan_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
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

  IF v_subscription.status = 'active' THEN
    RETURN v_subscription.id;
  END IF;

  IF v_subscription.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_PENDING' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.subscriptions
  SET status = 'active',
      updated_at = now()
  WHERE id = v_subscription.id
    AND status = 'pending';

  RETURN v_subscription.id;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) TO authenticated;

COMMENT ON FUNCTION public.activate_pending_subscription(uuid, uuid, uuid) IS
  'Activates a pending subscription as the authenticated owner of its mess. RLS enforces ownership and a trigger sets the server-side activation date. Does not create meal ledger slots.';
