-- Phase 8 demo seed.
-- Run only after these five accounts have been created in Supabase Auth:
-- owner1@test.com, owner2@test.com, owner3@test.com,
-- student1@test.com, student2@test.com.
--
-- This script never inserts into auth.users or the legacy meal_ledger table.
-- It uses Auth-created profile IDs, promotes the three owner profiles through
-- this trusted database-admin seed operation, and appends demo events to the
-- canonical immutable meal_ledger_events stream.

DO $seed$
DECLARE
  v_owner1 uuid;
  v_owner2 uuid;
  v_owner3 uuid;
  v_student1 uuid;
  v_student2 uuid;
BEGIN
  SELECT id INTO v_owner1 FROM auth.users WHERE email = 'owner1@test.com';
  SELECT id INTO v_owner2 FROM auth.users WHERE email = 'owner2@test.com';
  SELECT id INTO v_owner3 FROM auth.users WHERE email = 'owner3@test.com';
  SELECT id INTO v_student1 FROM auth.users WHERE email = 'student1@test.com';
  SELECT id INTO v_student2 FROM auth.users WHERE email = 'student2@test.com';

  IF v_owner1 IS NULL OR v_owner2 IS NULL OR v_owner3 IS NULL
     OR v_student1 IS NULL OR v_student2 IS NULL THEN
    RAISE EXCEPTION
      'Phase 8 seed blocked: create all five requested users in Supabase Auth first.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(ARRAY[v_owner1, v_owner2, v_owner3, v_student1, v_student2]) AS ids(id)
    LEFT JOIN public.profiles p ON p.id = ids.id
    WHERE p.id IS NULL
  ) THEN
    RAISE EXCEPTION
      'Phase 8 seed blocked: one or more Auth users do not yet have a profile row.';
  END IF;

  UPDATE public.profiles
  SET role = 'mess_owner',
      full_name = CASE id
        WHEN v_owner1 THEN 'Demo Owner One'
        WHEN v_owner2 THEN 'Demo Owner Two'
        WHEN v_owner3 THEN 'Demo Owner Three'
        ELSE full_name
      END
  WHERE id IN (v_owner1, v_owner2, v_owner3);

  UPDATE public.profiles
  SET full_name = CASE id
    WHEN v_student1 THEN 'Demo Student One'
    WHEN v_student2 THEN 'Demo Student Two'
    ELSE full_name
  END
  WHERE id IN (v_student1, v_student2);

  INSERT INTO public.messes (
    id, owner_id, name, location, status, description,
    address_line, city, state, postal_code, contact_phone,
    delivery_radius_km, food_type, upi_id, phone_number, qr_code_url
  ) VALUES
    (
      'a0000000-0000-4000-8000-000000000001', v_owner1,
      'Sunrise Tiffins', 'Demo Campus, India', 'approved',
      'Fresh vegetarian meals prepared daily for students.',
      'Demo Campus Road', 'Demo City', 'Jharkhand', '000000',
      '0000000001', 5.00, 'veg',
      'sunrise.demo@upi', '0000000001', NULL
    ),
    (
      'a0000000-0000-4000-8000-000000000002', v_owner2,
      'Royal Mess', 'Demo Campus, India', 'approved',
      'A balanced daily menu with vegetarian and non-vegetarian options.',
      'College Main Road', 'Demo City', 'Jharkhand', '000000',
      '0000000002', 4.00, 'both',
      'royal.demo@upi', '0000000002', NULL
    ),
    (
      'a0000000-0000-4000-8000-000000000003', v_owner3,
      'Annapurna Foods', 'Demo Campus, India', 'approved',
      'Simple homestyle meals served fresh every day.',
      'Hostel Service Lane', 'Demo City', 'Jharkhand', '000000',
      '0000000003', 6.00, 'veg',
      'annapurna.demo@upi', '0000000003', NULL
    )
  ON CONFLICT (id) DO UPDATE SET
    owner_id = EXCLUDED.owner_id,
    name = EXCLUDED.name,
    location = EXCLUDED.location,
    status = EXCLUDED.status,
    description = EXCLUDED.description,
    address_line = EXCLUDED.address_line,
    city = EXCLUDED.city,
    state = EXCLUDED.state,
    postal_code = EXCLUDED.postal_code,
    contact_phone = EXCLUDED.contact_phone,
    delivery_radius_km = EXCLUDED.delivery_radius_km,
    food_type = EXCLUDED.food_type,
    upi_id = EXCLUDED.upi_id,
    phone_number = EXCLUDED.phone_number,
    qr_code_url = EXCLUDED.qr_code_url;

  INSERT INTO public.mess_plans (
    id, mess_id, name, description, billing_mode, entitled_meals,
    meal_types, price_minor, currency_code, is_active
  ) VALUES
    (
      'b0000000-0000-4000-8000-000000000001',
      'a0000000-0000-4000-8000-000000000001',
      'Monthly Meal Plan', '90 meal credits for breakfast, lunch and dinner.',
      'MEAL_COUNTER', 90,
      ARRAY['breakfast', 'lunch', 'dinner'], 450000, 'INR', true
    ),
    (
      'b0000000-0000-4000-8000-000000000002',
      'a0000000-0000-4000-8000-000000000002',
      'Monthly Meal Plan', '90 meal credits for breakfast, lunch and dinner.',
      'MEAL_COUNTER', 90,
      ARRAY['breakfast', 'lunch', 'dinner'], 480000, 'INR', true
    ),
    (
      'b0000000-0000-4000-8000-000000000003',
      'a0000000-0000-4000-8000-000000000003',
      'Monthly Meal Plan', '90 meal credits for breakfast, lunch and dinner.',
      'MEAL_COUNTER', 90,
      ARRAY['breakfast', 'lunch', 'dinner'], 430000, 'INR', true
    )
  ON CONFLICT (id) DO UPDATE SET
    mess_id = EXCLUDED.mess_id,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    billing_mode = EXCLUDED.billing_mode,
    entitled_meals = EXCLUDED.entitled_meals,
    meal_types = EXCLUDED.meal_types,
    price_minor = EXCLUDED.price_minor,
    currency_code = EXCLUDED.currency_code,
    is_active = EXCLUDED.is_active;

  INSERT INTO public.mess_meal_settings (
    mess_id, meal_type, cutoff_time, service_start_time, service_end_time, is_available
  )
  SELECT m.id, meals.meal_type, meals.cutoff_time, meals.service_start_time,
         meals.service_end_time, true
  FROM public.messes m
  CROSS JOIN (
    VALUES
      ('breakfast', '07:30'::time, '08:00'::time, '09:30'::time),
      ('lunch',     '10:30'::time, '12:00'::time, '14:00'::time),
      ('dinner',    '17:30'::time, '19:00'::time, '21:00'::time)
  ) AS meals(meal_type, cutoff_time, service_start_time, service_end_time)
  WHERE m.id IN (
    'a0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000003'
  )
  ON CONFLICT (mess_id, meal_type) DO UPDATE SET
    cutoff_time = EXCLUDED.cutoff_time,
    service_start_time = EXCLUDED.service_start_time,
    service_end_time = EXCLUDED.service_end_time,
    is_available = EXCLUDED.is_available;

  INSERT INTO public.subscriptions (
    id, student_id, mess_id, plan_id, plan_name, start_date, status,
    billing_mode, entitled_meals, price_minor, currency_code, meal_types
  ) VALUES (
    'c0000000-0000-4000-8000-000000000001',
    v_student1,
    'a0000000-0000-4000-8000-000000000001',
    'b0000000-0000-4000-8000-000000000001',
    'Monthly Meal Plan',
    DATE '2026-12-01',
    'active',
    'MEAL_COUNTER',
    90,
    450000,
    'INR',
    ARRAY['breakfast', 'lunch', 'dinner']
  )
  ON CONFLICT (id) DO UPDATE SET
    student_id = EXCLUDED.student_id,
    mess_id = EXCLUDED.mess_id,
    plan_id = EXCLUDED.plan_id,
    plan_name = EXCLUDED.plan_name,
    start_date = EXCLUDED.start_date,
    status = EXCLUDED.status,
    billing_mode = EXCLUDED.billing_mode,
    entitled_meals = EXCLUDED.entitled_meals,
    price_minor = EXCLUDED.price_minor,
    currency_code = EXCLUDED.currency_code,
    meal_types = EXCLUDED.meal_types;

  -- Demo fixture rows are inserted by the database owner into the canonical
  -- append-only event stream. Runtime users remain restricted to the RPCs.
  INSERT INTO public.meal_ledger_events (
    id, subscription_id, meal_date, meal_type, event_type,
    actor_id, related_event_id, notes
  ) VALUES
    (
      'd0000000-0000-4000-8000-000000000001',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-11', 'breakfast', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    ),
    (
      'd0000000-0000-4000-8000-000000000002',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-11', 'breakfast', 'STUDENT_PAUSED',
      v_student1, 'd0000000-0000-4000-8000-000000000001',
      'Demo student pause'
    ),
    (
      'd0000000-0000-4000-8000-000000000003',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-11', 'lunch', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    ),
    (
      'd0000000-0000-4000-8000-000000000004',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-11', 'lunch', 'OWNER_MARKED_SERVED',
      v_owner1, 'd0000000-0000-4000-8000-000000000003',
      'Demo owner served confirmation'
    ),
    (
      'd0000000-0000-4000-8000-000000000005',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-11', 'dinner', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    ),
    (
      'd0000000-0000-4000-8000-000000000006',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-12', 'breakfast', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    ),
    (
      'd0000000-0000-4000-8000-000000000007',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-12', 'breakfast', 'STUDENT_PAUSED',
      v_student1, 'd0000000-0000-4000-8000-000000000006',
      'Demo student pause'
    ),
    (
      'd0000000-0000-4000-8000-000000000008',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-12', 'lunch', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    ),
    (
      'd0000000-0000-4000-8000-000000000009',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-12', 'lunch', 'OWNER_MARKED_SERVED',
      v_owner1, 'd0000000-0000-4000-8000-000000000008',
      'Demo owner served confirmation'
    ),
    (
      'd0000000-0000-4000-8000-000000000010',
      'c0000000-0000-4000-8000-000000000001',
      DATE '2026-12-12', 'dinner', 'SCHEDULED',
      NULL, NULL, 'Phase 8 demo schedule'
    )
  ON CONFLICT (id) DO NOTHING;
END
$seed$;
