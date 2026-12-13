-- Phase 18: admin dispute resolution. Dispute history is preserved; only resolution metadata changes.
create or replace function public.admin_list_open_disputes()
returns table (
  dispute_id uuid,
  student_name text,
  owner_name text,
  meal_date date,
  meal_type text,
  reason text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'AUTHENTICATION_REQUIRED';
  end if;
  select p.role into current_role
  from public.profiles p
  where p.id = (select auth.uid());
  if current_role is distinct from 'admin' then
    raise exception 'ADMIN_ROLE_REQUIRED';
  end if;

  return query
  select d.id, coalesce(sp.full_name, 'Student'), coalesce(op.full_name, 'Mess owner'),
         e.meal_date, e.meal_type, d.reason, d.created_at
  from public.disputes d
  join public.meal_ledger_events e on e.id = d.ledger_event_id
  join public.subscriptions s on s.id = e.subscription_id
  join public.messes m on m.id = s.mess_id
  left join public.profiles sp on sp.id = s.student_id
  left join public.profiles op on op.id = m.owner_id
  where d.status = 'OPEN'
  order by d.created_at asc;
end;
$$;

create or replace function public.admin_resolve_dispute_for_student(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role text;
  dispute_row public.disputes%rowtype;
  original_event public.meal_ledger_events%rowtype;
  adjustment_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into current_role from public.profiles p where p.id = (select auth.uid());
  if current_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;

  select * into dispute_row from public.disputes
  where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;

  insert into public.meal_ledger_events (
    subscription_id, meal_date, meal_type, event_type, actor_id,
    related_event_id, dispute_id, notes
  ) values (
    original_event.subscription_id, original_event.meal_date, original_event.meal_type,
    'DISPUTE_ADJUSTMENT', (select auth.uid()), original_event.id, dispute_row.id,
    'ADMIN_RESOLUTION: CREDIT_MEAL_TO_STUDENT'
  ) returning id into adjustment_id;

  update public.disputes
  set status = 'RESOLVED', resolved_by = (select auth.uid()),
      resolved_at = now(), resolution_notes = 'Resolved in favour of student; meal entitlement credited by ledger adjustment.',
      updated_at = now()
  where id = dispute_row.id and status = 'OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return adjustment_id;
end;
$$;

create or replace function public.admin_resolve_dispute_for_owner(p_dispute_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role text;
  dispute_row public.disputes%rowtype;
  original_event public.meal_ledger_events%rowtype;
  served_event_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  select p.role into current_role from public.profiles p where p.id = (select auth.uid());
  if current_role is distinct from 'admin' then raise exception 'ADMIN_ROLE_REQUIRED'; end if;

  select * into dispute_row from public.disputes
  where id = p_dispute_id and status = 'OPEN' for update;
  if not found then raise exception 'OPEN_DISPUTE_NOT_FOUND'; end if;
  select * into original_event from public.meal_ledger_events where id = dispute_row.ledger_event_id;
  if not found then raise exception 'ORIGINAL_LEDGER_EVENT_NOT_FOUND'; end if;

  insert into public.meal_ledger_events (
    subscription_id, meal_date, meal_type, event_type, actor_id,
    related_event_id, dispute_id, notes
  ) values (
    original_event.subscription_id, original_event.meal_date, original_event.meal_type,
    'OWNER_MARKED_SERVED', (select auth.uid()), original_event.id, dispute_row.id,
    'ADMIN_RESOLUTION: CONFIRMED_SERVED_FOR_OWNER'
  ) returning id into served_event_id;

  update public.disputes
  set status = 'RESOLVED', resolved_by = (select auth.uid()),
      resolved_at = now(), resolution_notes = 'Resolved in favour of mess owner; served status confirmed by ledger event.',
      updated_at = now()
  where id = dispute_row.id and status = 'OPEN';
  if not found then raise exception 'DISPUTE_RESOLUTION_RACE'; end if;
  return served_event_id;
end;
$$;

revoke all on function public.admin_list_open_disputes() from public, anon;
revoke all on function public.admin_resolve_dispute_for_student(uuid) from public, anon;
revoke all on function public.admin_resolve_dispute_for_owner(uuid) from public, anon;
grant execute on function public.admin_list_open_disputes() to authenticated;
grant execute on function public.admin_resolve_dispute_for_student(uuid) to authenticated;
grant execute on function public.admin_resolve_dispute_for_owner(uuid) to authenticated;
