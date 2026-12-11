-- Consolidate profile SELECT access into one permissive policy.
begin;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_select_active_mess_students on public.profiles;

create policy profiles_select_own_or_active_mess_students
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (
      role = 'student'
      and exists (
        select 1
        from public.subscriptions as s
        join public.messes as m on m.id = s.mess_id
        where s.student_id = profiles.id
          and s.status = 'active'
          and m.owner_id = (select auth.uid())
      )
    )
  );

commit;
