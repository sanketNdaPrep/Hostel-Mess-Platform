-- Consolidate admin access into the existing mess policies to avoid extra permissive policies.
drop policy messes_select_admin_managed_admin on public.messes;
drop policy messes_update_admin_managed_admin on public.messes;

alter policy messes_select_approved_or_owner
  on public.messes
  using (
    status = 'approved'
    or owner_id = (select auth.uid())
    or (admin_managed = true and (select private.is_current_user_admin()))
  );

alter policy messes_update_owner
  on public.messes
  using (
    (owner_id = (select auth.uid()) and (select private.is_current_user_mess_owner()))
    or (admin_managed = true and owner_id is null and (select private.is_current_user_admin()))
  )
  with check (
    (owner_id = (select auth.uid()) and (select private.is_current_user_mess_owner()))
    or (admin_managed = true and owner_id is null and (select private.is_current_user_admin()))
  );
