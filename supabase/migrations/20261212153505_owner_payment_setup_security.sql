-- Keep payment QR uploads limited to verified mess owners and expose a narrow, RLS-respecting update RPC.
DROP POLICY IF EXISTS mess_payment_qr_owner_upload ON storage.objects;

CREATE POLICY mess_payment_qr_owner_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'mess-payment-qr'
    AND (storage.foldername(storage.objects.name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.messes AS m
      WHERE m.owner_id = (SELECT auth.uid())
        AND m.id::text = (storage.foldername(storage.objects.name))[2]
        AND EXISTS (
          SELECT 1
          FROM public.profiles AS p
          WHERE p.id = (SELECT auth.uid())
            AND p.role = 'mess_owner'
        )
    )
  );

CREATE OR REPLACE FUNCTION public.save_mess_payment_details(
  p_mess_id uuid,
  p_upi_id text,
  p_phone_number text,
  p_qr_code_url text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'AUTHENTICATION_REQUIRED';
  END IF;

  UPDATE public.messes
  SET
    upi_id = p_upi_id,
    phone_number = p_phone_number,
    qr_code_url = p_qr_code_url
  WHERE id = p_mess_id
    AND owner_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'mess_owner'
    );

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.save_mess_payment_details(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_mess_payment_details(uuid, text, text, text) TO authenticated;
