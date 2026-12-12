-- Qualify storage.objects.name explicitly so the folder check cannot bind to messes.name.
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
    )
  );
