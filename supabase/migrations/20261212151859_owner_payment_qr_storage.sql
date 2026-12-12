-- Public payment QR images are readable by students; uploads are restricted to the owning mess owner.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'mess-payment-qr',
  'mess-payment-qr',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'mess_payment_qr_owner_upload'
  ) THEN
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
  END IF;
END
$$;
