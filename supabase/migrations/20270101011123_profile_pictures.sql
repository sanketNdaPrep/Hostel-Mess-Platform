-- Profile pictures: a PRIVATE storage bucket and one optional column on profile_details.
-- Additive only: nothing existing is changed or removed.
--
-- Storage layout inside bucket `profile-pictures` (the first folder is always the account id):
--   {user_id}/avatar-<uuid>.webp|jpg      one file per upload; the current one is named in profile_details.avatar_path
-- The bucket is private: the picture is shown through a short-lived signed link created for the account
-- itself. Owners, other students, admins and signed-out visitors cannot read or list anyone else's folder.

-- ---------------------------------------------------------------- bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-pictures',
  'profile-pictures',
  false,
  1048576,
  ARRAY['image/webp', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- New file names are unique, so there is no overwrite and therefore no UPDATE policy.
CREATE POLICY profile_pictures_own_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-pictures'
    AND (storage.foldername(storage.objects.name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY profile_pictures_own_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'profile-pictures'
    AND (storage.foldername(storage.objects.name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY profile_pictures_own_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-pictures'
    AND (storage.foldername(storage.objects.name))[1] = (SELECT auth.uid())::text
  );

-- ---------------------------------------------------------------- profile_details.avatar_path
ALTER TABLE public.profile_details ADD COLUMN avatar_path text;

-- The stored path must sit in the account's own folder and have the expected shape.
ALTER TABLE public.profile_details
  ADD CONSTRAINT profile_details_avatar_path_check
  CHECK (
    avatar_path IS NULL
    OR avatar_path ~ ('^' || user_id::text || '/avatar-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')
  );

GRANT INSERT (avatar_path) ON public.profile_details TO authenticated;
GRANT UPDATE (avatar_path) ON public.profile_details TO authenticated;
