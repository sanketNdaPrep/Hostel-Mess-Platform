-- 1) The five admin_* functions declared a plpgsql variable named "current_role". CURRENT_ROLE is a
--    reserved SQL keyword, so `current_role is distinct from 'admin'` compared the *database* role
--    ('authenticated') to 'admin' and raised ADMIN_ROLE_REQUIRED for every caller, including real admins.
--    Recreated with an unambiguous variable name; bodies are otherwise unchanged. Existing grants are kept.

create or replace function public.admin_list_pending_owner_applications()
returns table(application_id uuid, user_id uuid, email text, mess_name text, phone_number text, upi_id text, created_at timestamp with time zone)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_caller_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;

  select p.role into v_caller_role
  from public.profiles as p
  where p.id = (select auth.uid());

  if v_caller_role is distinct from 'admin' then
    raise exception 'ADMIN_ROLE_REQUIRED';
  end if;

  return query
  select oa.id, oa.user_id, u.email::text, oa.mess_name, oa.phone_number, oa.upi_id, oa.created_at
  from public.owner_applications as oa
  inner join auth.users as u on u.id = oa.user_id
  where oa.status = 'pending'
  order by oa.created_at asc;
end;
$function$;

create or replace function public.admin_approve_owner_application(p_user_id uuid, p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_caller_role text;
  target_role text;
  application_row public.owner_applications%rowtype;
  created_mess_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;

  select p.role into v_caller_role
  from public.profiles as p
  where p.id = (select auth.uid());

  if v_caller_role is distinct from 'admin' then
    raise exception 'ADMIN_ROLE_REQUIRED';
  end if;

  select oa.* into application_row
  from public.owner_applications as oa
  where oa.id = p_application_id
    and oa.user_id = p_user_id
    and oa.status = 'pending'
  for update;

  if not found then
    raise exception 'PENDING_APPLICATION_NOT_FOUND';
  end if;

  select p.role into target_role
  from public.profiles as p
  where p.id = p_user_id
  for update;

  if target_role is distinct from 'student' then
    raise exception 'APPLICANT_MUST_BE_STUDENT';
  end if;

  update public.profiles
  set role = 'mess_owner',
      updated_at = now()
  where id = p_user_id;

  insert into public.messes (owner_id, name, status, phone_number, upi_id)
  values (p_user_id, application_row.mess_name, 'pending', application_row.phone_number, application_row.upi_id)
  returning id into created_mess_id;

  update public.owner_applications
  set status = 'approved'
  where id = p_application_id
    and user_id = p_user_id
    and status = 'pending';

  if not found then
    raise exception 'APPLICATION_STATUS_UPDATE_FAILED';
  end if;

  return created_mess_id;
end;
$function$;

create or replace function public.admin_list_open_disputes()
returns table(dispute_id uuid, student_name text, owner_name text, meal_date date, meal_type text, reason text, created_at timestamp with time zone)
language plpgsql
security definer
set search_path to ''
as $function$
declare v_caller_role text;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into v_caller_role from public.profiles p where p.id = (select auth.uid());
  if v_caller_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
  return query
  select d.id, coalesce(sp.full_name, 'Student'), coalesce(op.full_name, 'Mess owner'), e.meal_date, e.meal_type, d.reason, d.created_at
  from public.disputes d
  join public.meal_ledger_events e on e.id = d.ledger_event_id
  join public.subscriptions s on s.id = e.subscription_id
  join public.messes m on m.id = s.mess_id
  left join public.profiles sp on sp.id = s.student_id
  left join public.profiles op on op.id = m.owner_id
  where d.status = 'OPEN' order by d.created_at asc;
end; $function$;

create or replace function public.admin_resolve_dispute_for_owner(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare v_caller_role text; dispute_row public.disputes%rowtype; original_event public.meal_ledger_events%rowtype; served_event_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into v_caller_role from public.profiles p where p.id = (select auth.uid());
  if v_caller_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
  select * into dispute_row from public.disputes where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;
  insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, related_event_id, dispute_id, notes)
  values (original_event.subscription_id, original_event.meal_date, original_event.meal_type, 'OWNER_MARKED_SERVED', (select auth.uid()), original_event.id, dispute_row.id, 'ADMIN_RESOLUTION: CONFIRMED_SERVED_FOR_OWNER')
  returning id into served_event_id;
  update public.disputes set status='RESOLVED', resolved_by=(select auth.uid()), resolved_at=now(),
    resolution_notes='Resolved in favour of mess owner; served status confirmed by ledger event.', updated_at=now()
  where id=dispute_row.id and status='OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return served_event_id;
end; $function$;

create or replace function public.admin_resolve_dispute_for_student(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare v_caller_role text; dispute_row public.disputes%rowtype; original_event public.meal_ledger_events%rowtype; adjustment_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into v_caller_role from public.profiles p where p.id = (select auth.uid());
  if v_caller_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;
  select * into dispute_row from public.disputes where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;
  insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, related_event_id, dispute_id, notes)
  values (original_event.subscription_id, original_event.meal_date, original_event.meal_type, 'DISPUTE_ADJUSTMENT', (select auth.uid()), original_event.id, dispute_row.id, 'ADMIN_RESOLUTION: CREDIT_MEAL_TO_STUDENT')
  returning id into adjustment_id;
  update public.disputes set status='RESOLVED', resolved_by=(select auth.uid()), resolved_at=now(),
    resolution_notes='Resolved in favour of student; meal entitlement credited by ledger adjustment.', updated_at=now()
  where id=dispute_row.id and status='OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return adjustment_id;
end; $function$;

-- 2) messes INSERT policy read public.profiles directly; profiles' SELECT policy reads subscriptions,
--    whose owner policy reads messes -> "infinite recursion detected in policy for relation messes" (42P17).
--    Use the SECURITY DEFINER helper, exactly as the UPDATE policy already does.
drop policy if exists messes_insert_owner_pending on public.messes;
create policy messes_insert_owner_pending on public.messes
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status = 'pending'
    and (select private.is_current_user_mess_owner())
  );

-- 3) PostgREST upserts (ON CONFLICT DO UPDATE SET p256dh = excluded.p256dh, ...) need SELECT on every
--    column they read from the proposed row. RLS still limits reads to the student's own rows.
grant select on public.push_subscriptions to authenticated;
