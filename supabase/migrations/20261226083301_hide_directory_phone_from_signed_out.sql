-- Phone numbers in the Ranchi directory are visible to signed-in users only.
-- Signed-out visitors keep every other column of published listings (RLS still limits rows to is_published).
revoke select on table public.directory_listings from anon;

grant select (
  id, source_number, name, zone, area, address,
  listed_rating, listed_review_count, food_details, timings, menu_details,
  pricing_details, maps_url, gallery_url, source_note, is_published,
  created_at, updated_at
) on public.directory_listings to anon;

comment on column public.directory_listings.phone is
  'Contact number from public sources. Column SELECT is NOT granted to anon: signed-in users only.';
