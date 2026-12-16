-- Task 8 RLS audit, round 1.
-- 1) push_subscriptions had RLS policies but NO table grants for `authenticated`, so enabling push
--    reminders always failed with "permission denied". Grant the columns the app uses.
-- 2) Anonymous visitors could read every approved mess's UPI id, phone numbers and QR url straight
--    from the API. Anonymous reads are now limited to the public listing columns (owner_id stays visible
--    because RLS sub-selects on other tables reference it). Signed-in students still read payment details.
-- 3) nearby_messes returns payment/contact columns, so it is no longer callable by anonymous visitors.
-- 4) Disputes are created only by SECURITY DEFINER functions; remove the unused direct INSERT grant.

grant select (id, student_id, endpoint, expiration_time, created_at, updated_at) on public.push_subscriptions to authenticated;
grant insert (student_id, endpoint, p256dh, auth, expiration_time, updated_at) on public.push_subscriptions to authenticated;
grant update (student_id, endpoint, p256dh, auth, expiration_time, updated_at) on public.push_subscriptions to authenticated;
grant delete on public.push_subscriptions to authenticated;

revoke select on public.messes from anon;
grant select (id, owner_id, name, location, status, created_at, description, address_line, city, state,
  postal_code, latitude, longitude, updated_at, delivery_radius_km, food_type, cover_image_url, location_geog)
  on public.messes to anon;

revoke execute on function public.nearby_messes(double precision, double precision, double precision) from public, anon;
grant execute on function public.nearby_messes(double precision, double precision, double precision) to authenticated, service_role;

revoke insert on public.disputes from authenticated;
comment on table public.disputes is 'Persistent disputes. Created only by SECURITY DEFINER functions (no direct insert grant); resolved only by admin functions that append DISPUTE_ADJUSTMENT / OWNER_MARKED_SERVED events.';
