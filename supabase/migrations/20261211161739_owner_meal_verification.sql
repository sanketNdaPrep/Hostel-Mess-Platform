-- Phase 6: owner served verification and automatic pause dispute creation.
begin;

create policy profiles_select_active_mess_students
  on public.profiles
  for select
  to authenticated
  using (
    role = 'student'
    and exists (
      select 1 from public.subscriptions as s
      join public.messes as m on m.id = s.mess_id
      where s.student_id = profiles.id
        and s.status = 'active'
        and m.owner_id = (select auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION private.mark_meal_served(p_subscription_id uuid, p_meal_date date, p_meal_type text, p_idempotency_key uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_subscription public.subscriptions%rowtype;
  v_allowed_meal_types text[];
  v_setting public.mess_meal_settings%rowtype;
  v_scheduled_event_id uuid;
  v_latest_event_type text;
  v_existing_event_id uuid;
  v_event_id uuid;
  v_dispute_id uuid;
  v_disputed boolean := false;
  v_idempotency_key uuid := coalesce(p_idempotency_key, pg_catalog.gen_random_uuid());
  v_today_ist date := (pg_catalog.clock_timestamp() at time zone 'Asia/Kolkata')::date;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTHENTICATION_REQUIRED';
  end if;

  if not exists (
    select 1
    from public.profiles as p
    where p.id = v_user_id
      and p.role = 'mess_owner'
  ) then
    raise exception using errcode = '42501', message = 'MESS_OWNER_ROLE_REQUIRED';
  end if;

  if p_subscription_id is null
    or p_meal_date is null
    or p_meal_type is null
    or p_meal_type not in ('breakfast', 'lunch', 'dinner')
  then
    raise exception using errcode = '22023', message = 'INVALID_MEAL_SLOT';
  end if;

  select s.*
    into v_subscription
  from public.subscriptions as s
  join public.messes as m on m.id = s.mess_id
  where s.id = p_subscription_id
    and m.owner_id = v_user_id
  for update of s;

  if not found then
    raise exception using errcode = '42501', message = 'SUBSCRIPTION_NOT_ACCESSIBLE';
  end if;

  select e.id
    into v_existing_event_id
  from public.meal_ledger_events as e
  where e.idempotency_key = v_idempotency_key;

  if found then
    if not exists (
      select 1
      from public.meal_ledger_events as e
      where e.id = v_existing_event_id
        and e.subscription_id = p_subscription_id
        and e.meal_date = p_meal_date
        and e.meal_type = p_meal_type
        and e.event_type = 'OWNER_MARKED_SERVED'
        and e.actor_id = v_user_id
    ) then
      raise exception using errcode = '23505', message = 'IDEMPOTENCY_KEY_ALREADY_USED';
    end if;

    -- Preserve the original dispute link even if a future resolver closes it.
    select d.id
      into v_dispute_id
    from public.disputes as d
    where d.ledger_event_id = v_existing_event_id
      and d.status in ('OPEN', 'UNDER_REVIEW')
    order by d.created_at desc
    limit 1;

    return pg_catalog.jsonb_build_object(
      'event_id', v_existing_event_id,
      'dispute_id', v_dispute_id,
      'disputed', v_dispute_id is not null
    );
  end if;

  if v_subscription.status is distinct from 'active' then
    raise exception using errcode = '55000', message = 'SUBSCRIPTION_NOT_ACTIVE';
  end if;

  if p_meal_date > v_today_ist then
    raise exception using errcode = '22023', message = 'CANNOT_MARK_FUTURE_MEAL_SERVED';
  end if;

  v_allowed_meal_types := v_subscription.meal_types;
  if v_allowed_meal_types is null and v_subscription.plan_id is not null then
    select mp.meal_types
      into v_allowed_meal_types
    from public.mess_plans as mp
    where mp.id = v_subscription.plan_id;
  end if;

  if v_allowed_meal_types is null
    or not (p_meal_type = any(v_allowed_meal_types))
  then
    raise exception using errcode = '22023', message = 'MEAL_NOT_INCLUDED_IN_SUBSCRIPTION';
  end if;

  select settings.*
    into v_setting
  from public.mess_meal_settings as settings
  where settings.mess_id = v_subscription.mess_id
    and settings.meal_type = p_meal_type;

  if not found
    or not v_setting.is_available
    or not (
      pg_catalog.date_part('isodow', p_meal_date::timestamp)::smallint
      = any(v_setting.available_days)
    )
  then
    raise exception using errcode = '55000', message = 'MEAL_NOT_AVAILABLE_ON_DATE';
  end if;

  select e.id
    into v_scheduled_event_id
  from public.meal_ledger_events as e
  where e.subscription_id = p_subscription_id
    and e.meal_date = p_meal_date
    and e.meal_type = p_meal_type
    and e.event_type = 'SCHEDULED';

  if not found then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_NOT_SCHEDULED';
  end if;

  select e.event_type
    into v_latest_event_type
  from public.meal_ledger_events as e
  where e.related_event_id = v_scheduled_event_id
  order by e.event_no desc
  limit 1;

  if v_latest_event_type in (
    'OWNER_MARKED_SERVED',
    'OWNER_MARKED_NOT_SERVED',
    'DISPUTE_OPENED',
    'DISPUTE_ADJUSTMENT'
  ) then
    raise exception using errcode = '55000', message = 'MEAL_SLOT_ALREADY_FINALIZED';
  end if;

  v_disputed := v_latest_event_type = 'STUDENT_PAUSED';

  insert into public.meal_ledger_events (
    subscription_id,
    meal_date,
    meal_type,
    event_type,
    actor_id,
    related_event_id,
    idempotency_key,
    notes
  )
  values (
    p_subscription_id,
    p_meal_date,
    p_meal_type,
    'OWNER_MARKED_SERVED',
    v_user_id,
    v_scheduled_event_id,
    v_idempotency_key,
    case when v_disputed
      then 'Owner reported this meal as served after the student had paused it.'
      else null
    end
  )
  returning id into v_event_id;

  if v_disputed then
    insert into public.disputes (
      ledger_event_id,
      raised_by,
      reason,
      status
    )
    values (
      v_event_id,
      v_user_id,
      'Owner reported this meal as served after the student had paused it. Please review the service record.',
      'OPEN'
    )
    returning id into v_dispute_id;

    insert into public.meal_ledger_events (
      subscription_id,
      meal_date,
      meal_type,
      event_type,
      actor_id,
      related_event_id,
      dispute_id,
      notes
    )
    values (
      p_subscription_id,
      p_meal_date,
      p_meal_type,
      'DISPUTE_OPENED',
      v_user_id,
      v_scheduled_event_id,
      v_dispute_id,
      'A dispute was opened automatically because a paused meal was marked served by the mess owner.'
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'event_id', v_event_id,
    'dispute_id', v_dispute_id,
    'disputed', v_disputed
  );
end;
$function$


revoke all on function private.mark_meal_served(uuid, date, text, uuid)
  from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.mark_meal_served(uuid, date, text, uuid)
  to authenticated;

create or replace function public.mark_meal_served(
  p_subscription_id uuid,
  p_meal_date date,
  p_meal_type text,
  p_idempotency_key uuid default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.mark_meal_served(
    p_subscription_id,
    p_meal_date,
    p_meal_type,
    p_idempotency_key
  );
$function$;

revoke all on function public.mark_meal_served(uuid, date, text, uuid)
  from public, anon, authenticated;
grant execute on function public.mark_meal_served(uuid, date, text, uuid)
  to authenticated;

comment on function public.mark_meal_served(uuid, date, text, uuid) is
  'Owner-only RPC. Appends OWNER_MARKED_SERVED; if the latest slot state is STUDENT_PAUSED, atomically creates an OPEN dispute and appends DISPUTE_OPENED.';

commit;
