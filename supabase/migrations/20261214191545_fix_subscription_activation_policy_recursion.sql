-- The owner activation policy joined public.profiles, whose SELECT policy reads
-- public.subscriptions again, so every owner UPDATE failed with
-- "infinite recursion detected in policy for relation subscriptions" (42P17).
-- Use the SECURITY DEFINER helper (bypasses profiles RLS) like messes_update_owner does.
drop policy if exists subscriptions_owner_activate_pending on public.subscriptions;

create policy subscriptions_owner_activate_pending
  on public.subscriptions
  for update
  to authenticated
  using (
    status = 'pending'
    and exists (
      select 1 from public.messes mess
      where mess.id = subscriptions.mess_id
        and mess.owner_id = (select auth.uid())
    )
    and (select private.is_current_user_mess_owner())
  )
  with check (
    status = 'active'
    and exists (
      select 1 from public.messes mess
      where mess.id = subscriptions.mess_id
        and mess.owner_id = (select auth.uid())
    )
    and (select private.is_current_user_mess_owner())
  );
