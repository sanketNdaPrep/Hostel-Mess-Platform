-- Phase 3: metadata needed by the student discovery cards.
-- Existing listings remain valid; unclassified food types and missing image URLs
-- stay NULL until the listing owner supplies the information.

alter table public.messes
  add column if not exists food_type text,
  add column if not exists cover_image_url text;

alter table public.messes
  drop constraint if exists messes_food_type_check,
  add constraint messes_food_type_check
    check (food_type is null or food_type in ('veg', 'non_veg', 'both')),
  drop constraint if exists messes_cover_image_url_check,
  add constraint messes_cover_image_url_check
    check (
      cover_image_url is null
      or (
        char_length(cover_image_url) <= 2048
        and cover_image_url ~* '^https://'
      )
    );

grant update (food_type, cover_image_url) on public.messes to authenticated;

comment on column public.messes.food_type is
  'Dietary category for discovery filters: veg, non_veg, both, or null when not specified.';
comment on column public.messes.cover_image_url is
  'HTTPS cover image URL displayed on public mess discovery cards.';
