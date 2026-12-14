-- Task 2 (hardening roadmap): function exposure hygiene. No behaviour change.

-- 1) Trigger function never needs to be callable by API roles. EXECUTE on a trigger
--    function is checked when the trigger is created, not when it fires, so this
--    does not affect location syncing (same pattern as private.set_updated_at).
revoke all on function private.sync_mess_location_geog() from public, anon, authenticated;

-- 2) Record why each advisor-flagged SECURITY DEFINER function is intentionally
--    callable by signed-in users. Each one authorizes the caller itself.
comment on function public.admin_approve_owner_application(uuid, uuid) is
  'SECURITY DEFINER by design. Called from the admin dashboard with the admin''s own session. Self-authorizes: auth.uid() required and profiles.role must be admin. Supabase advisor 0029 accepted.';
comment on function public.admin_list_open_disputes() is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() required and profiles.role must be admin. Supabase advisor 0029 accepted.';
comment on function public.admin_list_pending_owner_applications() is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() required and profiles.role must be admin. Reads auth.users email. Supabase advisor 0029 accepted.';
comment on function public.admin_resolve_dispute_for_owner(uuid) is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() required and profiles.role must be admin. Appends OWNER_MARKED_SERVED; never edits history. Supabase advisor 0029 accepted.';
comment on function public.admin_resolve_dispute_for_student(uuid) is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() required and profiles.role must be admin. Appends DISPUTE_ADJUSTMENT; never edits history. Supabase advisor 0029 accepted.';
comment on function public.create_pending_subscription(uuid) is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() required and caller must have the student role. Always creates the row for auth.uid(). Supabase advisor 0029 accepted.';
comment on function public.toggle_meal_pause(uuid, date, text, uuid) is
  'SECURITY DEFINER by design. Self-authorizes: auth.uid() must own the subscription, student role required, cutoff enforced with database time in Asia/Kolkata. Supabase advisor 0029 accepted.';
