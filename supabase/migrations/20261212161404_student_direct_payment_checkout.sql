-- Allow verified students to create payment-pending subscriptions from an active plan.
-- All plan values are copied from the database; clients cannot set price or entitlement.
CREATE OR REPLACE FUNCTION public.create_pending_subscription(p_plan_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_student_id uuid := (SELECT auth.uid());
  v_plan record;
  v_subscription_id uuid;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS profile
    WHERE profile.id = v_student_id
      AND profile.role = 'student'
  ) THEN
    RAISE EXCEPTION 'STUDENT_ROLE_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT
    plan.id AS plan_id,
    plan.mess_id,
    plan.name AS plan_name,
    plan.billing_mode,
    plan.entitled_meals,
    plan.meal_types,
    plan.price_minor,
    plan.currency_code,
    mess.upi_id,
    mess.qr_code_url
  INTO v_plan
  FROM public.mess_plans AS plan
  JOIN public.messes AS mess ON mess.id = plan.mess_id
  WHERE plan.id = p_plan_id
    AND plan.is_active = true
    AND mess.status = 'approved'
  FOR SHARE OF plan, mess;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PLAN_NOT_AVAILABLE' USING ERRCODE = 'P0001';
  END IF;

  IF NULLIF(BTRIM(v_plan.upi_id), '') IS NULL
     AND NULLIF(BTRIM(v_plan.qr_code_url), '') IS NULL THEN
    RAISE EXCEPTION 'MESS_PAYMENT_NOT_CONFIGURED' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.subscriptions (
    student_id,
    mess_id,
    plan_id,
    plan_name,
    start_date,
    status,
    billing_mode,
    entitled_meals,
    price_minor,
    currency_code,
    meal_types
  )
  VALUES (
    v_student_id,
    v_plan.mess_id,
    v_plan.plan_id,
    v_plan.plan_name,
    (now() AT TIME ZONE 'Asia/Kolkata')::date,
    'pending',
    v_plan.billing_mode,
    v_plan.entitled_meals,
    v_plan.price_minor,
    v_plan.currency_code,
    v_plan.meal_types
  )
  ON CONFLICT (student_id, mess_id) DO NOTHING
  RETURNING id INTO v_subscription_id;

  IF v_subscription_id IS NOT NULL THEN
    RETURN v_subscription_id;
  END IF;

  -- A retry for the same pending plan is idempotent. Never overwrite an active
  -- or historical subscription, or silently switch a student's selected plan.
  SELECT subscription.id
  INTO v_subscription_id
  FROM public.subscriptions AS subscription
  WHERE subscription.student_id = v_student_id
    AND subscription.mess_id = v_plan.mess_id
    AND subscription.plan_id = v_plan.plan_id
    AND subscription.status = 'pending';

  IF v_subscription_id IS NOT NULL THEN
    RETURN v_subscription_id;
  END IF;

  RAISE EXCEPTION 'SUBSCRIPTION_ALREADY_EXISTS' USING ERRCODE = '23505';
END;
$$;

REVOKE ALL ON FUNCTION public.create_pending_subscription(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_pending_subscription(uuid) TO authenticated;

COMMENT ON FUNCTION public.create_pending_subscription(uuid) IS
  'Creates a payment-pending subscription for the authenticated student using server-verified active plan values. Does not activate access or create meal ledger slots.';
