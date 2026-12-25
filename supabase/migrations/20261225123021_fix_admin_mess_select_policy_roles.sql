-- Keep anonymous listing reads separate from authenticated admin-managed visibility.
drop policy messes_select_approved_or_owner on public.messes;
drop policy messes_select_suspended_subscriber on public.messes;

create policy messes_select_public_approved
  on public.messes
  for select
  to anon
  using (status = 'approved');

create policy messes_select_authenticated_approved_owner_admin
  on public.messes
  for select
  to authenticated
  using (
    status = 'approved'
    or owner_id = (select auth.uid())
    or (
      status = 'suspended'
      and (select private.is_subscriber_of_mess(messes.id))
    )
    or (
      admin_managed = true
      and (select private.is_current_user_admin())
    )
  );
