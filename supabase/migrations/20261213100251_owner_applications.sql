CREATE TABLE public.owner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mess_name text NOT NULL CHECK (char_length(btrim(mess_name)) BETWEEN 2 AND 120),
  phone_number text NOT NULL CHECK (char_length(btrim(phone_number)) BETWEEN 7 AND 20),
  upi_id text NOT NULL CHECK (char_length(btrim(upi_id)) BETWEEN 3 AND 255),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX owner_applications_user_id_created_at_idx
  ON public.owner_applications (user_id, created_at DESC);

CREATE UNIQUE INDEX owner_applications_one_pending_per_user_idx
  ON public.owner_applications (user_id)
  WHERE status = 'pending';

ALTER TABLE public.owner_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.owner_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.owner_applications TO authenticated;

CREATE POLICY owner_applications_select_own
  ON public.owner_applications
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY owner_applications_insert_own_pending
  ON public.owner_applications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND status = 'pending'
  );

CREATE POLICY owner_applications_admin_select
  ON public.owner_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
  );
