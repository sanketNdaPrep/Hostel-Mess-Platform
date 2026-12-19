-- Owner pictures: kitchen/gallery photos, a dish-photo library matched to menu items by name,
-- a short "how we count meals" note, and the public storage bucket that holds the files.
-- Additive only: nothing existing is changed or removed.
--
-- Storage layout inside bucket `mess-photos` (first folder is always the mess id):
--   {mess_id}/cover/<file>     cover picture (url saved in messes.cover_image_url)
--   {mess_id}/gallery/<file>   kitchen and dining photos (rows in mess_photos)
--   {mess_id}/dishes/<file>    dish pictures (rows in mess_dish_photos)

-- ---------------------------------------------------------------- bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'mess-photos',
  'mess-photos',
  true,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public URLs are served without a policy. Owners need these policies to upload, list and delete
-- files inside the folder named after their own mess. Students and visitors get none.
CREATE POLICY mess_photos_owner_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'mess-photos'
    AND (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1
      FROM public.messes AS m
      WHERE m.owner_id = (SELECT auth.uid())
        AND m.id::text = (storage.foldername(storage.objects.name))[1]
    )
  );

CREATE POLICY mess_photos_owner_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'mess-photos'
    AND (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1
      FROM public.messes AS m
      WHERE m.owner_id = (SELECT auth.uid())
        AND m.id::text = (storage.foldername(storage.objects.name))[1]
    )
  );

CREATE POLICY mess_photos_owner_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'mess-photos'
    AND (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1
      FROM public.messes AS m
      WHERE m.owner_id = (SELECT auth.uid())
        AND m.id::text = (storage.foldername(storage.objects.name))[1]
    )
  );

-- ---------------------------------------------------------------- messes.pricing_note
ALTER TABLE public.messes ADD COLUMN pricing_note text;
ALTER TABLE public.messes
  ADD CONSTRAINT messes_pricing_note_length
  CHECK (pricing_note IS NULL OR char_length(pricing_note) <= 500);

-- Column-level grants are used on messes, so the new column needs explicit ones.
-- It is public listing text (like description); owners edit it through the existing own-row policy.
GRANT SELECT (pricing_note) ON public.messes TO anon, authenticated;
GRANT UPDATE (pricing_note) ON public.messes TO authenticated;

-- ---------------------------------------------------------------- row limits
-- Keeps one mess from storing unlimited pictures. The advisory lock serialises concurrent inserts.
CREATE OR REPLACE FUNCTION private.enforce_mess_picture_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_max integer := TG_ARGV[0]::integer;
  v_count bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(TG_TABLE_NAME || ':' || NEW.mess_id::text));
  EXECUTE format('SELECT count(*) FROM public.%I WHERE mess_id = $1', TG_TABLE_NAME)
    INTO v_count USING NEW.mess_id;
  IF v_count >= v_max THEN
    RAISE EXCEPTION 'Picture limit reached (% per mess)', v_max USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION private.enforce_mess_picture_limit() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- mess_photos (kitchen / dining gallery)
CREATE TABLE public.mess_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id uuid NOT NULL REFERENCES public.messes (id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'kitchen' CHECK (kind IN ('kitchen', 'dining', 'other')),
  storage_path text NOT NULL,
  caption text CHECK (caption IS NULL OR char_length(caption) <= 120),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mess_photos_path_in_own_folder
    CHECK (storage_path ~ ('^' || mess_id::text || '/gallery/[A-Za-z0-9._-]{1,100}$') AND storage_path !~ '\.\.'),
  CONSTRAINT mess_photos_path_unique UNIQUE (storage_path)
);

CREATE INDEX mess_photos_mess_id_idx ON public.mess_photos (mess_id, sort_order, created_at);

CREATE TRIGGER mess_photos_limit
  BEFORE INSERT ON public.mess_photos
  FOR EACH ROW EXECUTE FUNCTION private.enforce_mess_picture_limit(10);

ALTER TABLE public.mess_photos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.mess_photos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.mess_photos TO anon, authenticated;
GRANT INSERT (mess_id, kind, storage_path, caption, sort_order) ON public.mess_photos TO authenticated;
GRANT UPDATE (kind, caption, sort_order) ON public.mess_photos TO authenticated;
GRANT DELETE ON public.mess_photos TO authenticated;
GRANT ALL ON public.mess_photos TO service_role;

-- Visibility follows the messes policies: approved messes for everyone, the owner's own mess,
-- and a suspended mess for its existing subscribers.
CREATE POLICY mess_photos_select_visible
  ON public.mess_photos
  FOR SELECT
  TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.messes AS m WHERE m.id = mess_photos.mess_id));

CREATE POLICY mess_photos_insert_owner
  ON public.mess_photos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY mess_photos_update_owner
  ON public.mess_photos
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY mess_photos_delete_owner
  ON public.mess_photos
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );

-- ---------------------------------------------------------------- mess_dish_photos (dish library)
-- dish_key is the normalised dish name (computed by lib/menu on the server, one source of truth for
-- matching). A menu item shows a picture when its normalised name equals a dish_key of the same mess.
CREATE TABLE public.mess_dish_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mess_id uuid NOT NULL REFERENCES public.messes (id) ON DELETE CASCADE,
  dish_name text NOT NULL CHECK (char_length(btrim(dish_name)) BETWEEN 1 AND 80),
  dish_key text NOT NULL CHECK (char_length(dish_key) BETWEEN 1 AND 80),
  image_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mess_dish_photos_path_in_own_folder
    CHECK (image_path ~ ('^' || mess_id::text || '/dishes/[A-Za-z0-9._-]{1,100}$') AND image_path !~ '\.\.'),
  CONSTRAINT mess_dish_photos_one_per_dish UNIQUE (mess_id, dish_key),
  CONSTRAINT mess_dish_photos_path_unique UNIQUE (image_path)
);

CREATE TRIGGER mess_dish_photos_limit
  BEFORE INSERT ON public.mess_dish_photos
  FOR EACH ROW EXECUTE FUNCTION private.enforce_mess_picture_limit(200);

ALTER TABLE public.mess_dish_photos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.mess_dish_photos FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.mess_dish_photos TO anon, authenticated;
GRANT INSERT (mess_id, dish_name, dish_key, image_path) ON public.mess_dish_photos TO authenticated;
GRANT UPDATE (dish_name, dish_key, image_path) ON public.mess_dish_photos TO authenticated;
GRANT DELETE ON public.mess_dish_photos TO authenticated;
GRANT ALL ON public.mess_dish_photos TO service_role;

CREATE POLICY mess_dish_photos_select_visible
  ON public.mess_dish_photos
  FOR SELECT
  TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.messes AS m WHERE m.id = mess_dish_photos.mess_id));

CREATE POLICY mess_dish_photos_insert_owner
  ON public.mess_dish_photos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_dish_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY mess_dish_photos_update_owner
  ON public.mess_dish_photos
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_dish_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_dish_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );

CREATE POLICY mess_dish_photos_delete_owner
  ON public.mess_dish_photos
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.is_current_user_mess_owner())
    AND EXISTS (
      SELECT 1 FROM public.messes AS m
      WHERE m.id = mess_dish_photos.mess_id AND m.owner_id = (SELECT auth.uid())
    )
  );
