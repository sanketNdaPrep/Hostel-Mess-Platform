begin;

-- The existing profiles SELECT policy joins messes, while the messes UPDATE
-- policy checks profiles. Move the role check into a private, narrowly scoped
-- helper so the policy cannot recurse through that cycle.
create or replace function private.is_current_user_mess_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id = (select auth.uid())
      and profile.role = 'mess_owner'
  );
$$;

revoke all on function private.is_current_user_mess_owner() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_current_user_mess_owner() to authenticated;

drop policy if exists messes_update_owner on public.messes;
create policy messes_update_owner
on public.messes
for update
to authenticated
using (
  owner_id = (select auth.uid())
  and (select private.is_current_user_mess_owner())
)
with check (
  owner_id = (select auth.uid())
  and (select private.is_current_user_mess_owner())
);

commit;
