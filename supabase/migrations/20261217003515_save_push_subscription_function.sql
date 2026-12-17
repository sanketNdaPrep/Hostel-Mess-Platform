-- Task 12: a browser push endpoint belongs to a browser, not to a student.
-- When a different student signs in on the same browser, the endpoint must move to
-- that student (otherwise the previous student's meal reminders keep arriving there).
-- Table RLS stays strict (students cannot touch other rows); this SECURITY DEFINER
-- function is the one validated path that may reassign an endpoint to the caller.

create or replace function private.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_expiration_time timestamptz
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = v_uid and p.role = 'student') then
    raise exception 'STUDENT_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if p_endpoint is null or p_endpoint !~* '^https://' or char_length(p_endpoint) > 2048 then
    raise exception 'INVALID_PUSH_SUBSCRIPTION' using errcode = '22023';
  end if;
  if p_p256dh is null or char_length(p_p256dh) not between 20 and 256
     or p_auth is null or char_length(p_auth) not between 8 and 128 then
    raise exception 'INVALID_PUSH_SUBSCRIPTION' using errcode = '22023';
  end if;

  -- Move the endpoint away from any previous owner on this browser.
  -- Their delivery records go with it (on delete cascade); the reminders stop here.
  delete from public.push_subscriptions
  where endpoint = p_endpoint
    and student_id <> v_uid;

  insert into public.push_subscriptions (student_id, endpoint, p256dh, auth, expiration_time, updated_at)
  values (v_uid, p_endpoint, p_p256dh, p_auth, p_expiration_time, now())
  on conflict (endpoint) do update
    set student_id = excluded.student_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        expiration_time = excluded.expiration_time,
        updated_at = now();

  return true;
end;
$$;

revoke all on function private.save_push_subscription(text, text, text, timestamptz) from public, anon;
grant execute on function private.save_push_subscription(text, text, text, timestamptz) to authenticated;

create or replace function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_expiration_time timestamptz default null
) returns boolean
language sql
security invoker
set search_path = ''
as $$
  select private.save_push_subscription(p_endpoint, p_p256dh, p_auth, p_expiration_time);
$$;

revoke all on function public.save_push_subscription(text, text, text, timestamptz) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, timestamptz) to authenticated;

comment on function private.save_push_subscription(text, text, text, timestamptz) is
  'SECURITY DEFINER by design: reassigns a browser push endpoint to the signed-in student (shared devices). Self-authorizes (auth.uid() must be a student) and validates inputs. Called only through public.save_push_subscription.';
