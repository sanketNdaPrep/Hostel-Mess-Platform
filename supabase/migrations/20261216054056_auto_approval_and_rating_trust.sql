-- Task 8b: automatic mess onboarding, auto-approval and rating-based trust.
-- No end_date column is added. meal_ledger_events is untouched.

-- 1. A mess can now be suspended automatically (hidden from discovery) because of ratings.
alter table public.messes drop constraint messes_status_check;
alter table public.messes
  add constraint messes_status_check check (status = any (array['pending','approved','suspended','banned']));

-- 2. Which listing requirements are still missing (internal; no API role can call it).
create or replace function private.mess_listing_gaps(p_mess_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select array_remove(array[
    case when coalesce(btrim(m.address_line), '') = ''
           or coalesce(btrim(m.city), '') = ''
           or coalesce(btrim(m.state), '') = '' then 'address' end,
    case when m.latitude is null or m.longitude is null then 'location' end,
    case when coalesce(btrim(m.phone_number), '') = '' then 'phone' end,
    case when coalesce(btrim(m.upi_id), '') = '' then 'upi_id' end,
    case when coalesce(btrim(m.qr_code_url), '') = '' then 'qr_code' end,
    case when not exists (
      select 1 from public.mess_plans p where p.mess_id = m.id and p.is_active
    ) then 'plan' end,
    case when not exists (
      select 1 from public.mess_meal_settings s where s.mess_id = m.id and s.is_available
    ) then 'meal_settings' end
  ], null)
  from public.messes m
  where m.id = p_mess_id;
$$;
revoke all on function private.mess_listing_gaps(uuid) from public, anon, authenticated;

-- 3. Owner-facing checklist (ownership checked inside; null when not the owner).
create or replace function private.get_owner_mess_listing_gaps(p_mess_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select private.mess_listing_gaps(m.id)
  from public.messes m
  where m.id = p_mess_id and m.owner_id = (select auth.uid());
$$;
revoke all on function private.get_owner_mess_listing_gaps(uuid) from public, anon, authenticated;
grant execute on function private.get_owner_mess_listing_gaps(uuid) to authenticated;

create or replace function public.get_mess_listing_gaps(p_mess_id uuid)
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  select private.get_owner_mess_listing_gaps(p_mess_id);
$$;
revoke all on function public.get_mess_listing_gaps(uuid) from public, anon;
grant execute on function public.get_mess_listing_gaps(uuid) to authenticated;

-- 4. Approve a pending mess once nothing is missing. Never touches suspended/banned.
create or replace function private.try_auto_approve_mess(p_mess_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.messes
  set status = 'approved'
  where id = p_mess_id
    and status = 'pending'
    and cardinality(coalesce(private.mess_listing_gaps(p_mess_id), array['missing'])) = 0;
end;
$$;
revoke all on function private.try_auto_approve_mess(uuid) from public, anon, authenticated;

create or replace function private.trg_auto_approve_mess()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'messes' then
    perform private.try_auto_approve_mess(new.id);
  else
    perform private.try_auto_approve_mess(new.mess_id);
  end if;
  return null;
end;
$$;
revoke all on function private.trg_auto_approve_mess() from public, anon, authenticated;

create trigger messes_auto_approve
  after insert or update on public.messes
  for each row execute function private.trg_auto_approve_mess();
create trigger mess_plans_auto_approve
  after insert or update on public.mess_plans
  for each row execute function private.trg_auto_approve_mess();
create trigger mess_meal_settings_auto_approve
  after insert or update on public.mess_meal_settings
  for each row execute function private.trg_auto_approve_mess();

-- 5. Rating-based trust: suspend on bad ratings, reinstate on recovery (needs 10+ reviews).
create or replace function private.evaluate_mess_trust(p_mess_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_count bigint;
  v_avg numeric;
begin
  select m.status into v_status from public.messes m where m.id = p_mess_id for update;
  if v_status is null then return; end if;

  select count(*), avg(r.rating) into v_count, v_avg
  from public.reviews r where r.mess_id = p_mess_id;

  if v_count < 10 then return; end if;

  if v_status = 'approved' and v_avg < 2.5 then
    update public.messes set status = 'suspended' where id = p_mess_id;
  elsif v_status = 'suspended' and v_avg >= 3.0 then
    update public.messes set status = 'approved' where id = p_mess_id;
  end if;
end;
$$;
revoke all on function private.evaluate_mess_trust(uuid) from public, anon, authenticated;

create or replace function private.trg_reviews_evaluate_trust()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.evaluate_mess_trust(new.mess_id);
  return null;
end;
$$;
revoke all on function private.trg_reviews_evaluate_trust() from public, anon, authenticated;

create trigger reviews_evaluate_trust
  after insert on public.reviews
  for each row execute function private.trg_reviews_evaluate_trust();

-- 6. Existing subscribers can still read a suspended mess they belong to (signed-in only).
create or replace function private.is_subscriber_of_mess(p_mess_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.mess_id = p_mess_id and s.student_id = (select auth.uid())
  );
$$;
revoke all on function private.is_subscriber_of_mess(uuid) from public, anon, authenticated;
grant execute on function private.is_subscriber_of_mess(uuid) to authenticated;

create policy messes_select_suspended_subscriber on public.messes
  for select to authenticated
  using (status = 'suspended' and (select private.is_subscriber_of_mess(id)));

create policy mess_meal_settings_select_suspended_subscriber on public.mess_meal_settings
  for select to authenticated
  using ((select private.is_subscriber_of_mess(mess_id))
         and exists (select 1 from public.messes m where m.id = mess_meal_settings.mess_id and m.status = 'suspended'));

create policy mess_weekly_menu_select_suspended_subscriber on public.mess_weekly_menu
  for select to authenticated
  using ((select private.is_subscriber_of_mess(mess_id))
         and exists (select 1 from public.messes m where m.id = mess_weekly_menu.mess_id and m.status = 'suspended'));

-- 7. Instant owner onboarding (replaces manual admin approval for new owners).
create or replace function private.become_mess_owner(
  p_mess_name text,
  p_phone_number text,
  p_upi_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_role text;
  v_name text := btrim(coalesce(p_mess_name, ''));
  v_phone text := btrim(coalesce(p_phone_number, ''));
  v_upi text := btrim(coalesce(p_upi_id, ''));
  v_mess_id uuid;
begin
  if v_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_user_id for update;
  if v_role is distinct from 'student' then
    raise exception 'STUDENT_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120
     or char_length(v_phone) < 7 or char_length(v_phone) > 20
     or v_phone !~ '^\+?[0-9\s()-]+$'
     or char_length(v_upi) < 3 or char_length(v_upi) > 255
     or v_upi !~ '^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$' then
    raise exception 'INVALID_OWNER_DETAILS' using errcode = '22023';
  end if;

  insert into public.owner_applications (user_id, mess_name, phone_number, upi_id, status)
  values (v_user_id, v_name, v_phone, v_upi, 'approved');

  update public.profiles set role = 'mess_owner', updated_at = now() where id = v_user_id;

  insert into public.messes (owner_id, name, status, phone_number, upi_id)
  values (v_user_id, v_name, 'pending', v_phone, v_upi)
  returning id into v_mess_id;

  return v_mess_id;
end;
$$;
revoke all on function private.become_mess_owner(text, text, text) from public, anon, authenticated;
grant execute on function private.become_mess_owner(text, text, text) to authenticated;

create or replace function public.become_mess_owner(p_mess_name text, p_phone_number text, p_upi_id text)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.become_mess_owner(p_mess_name, p_phone_number, p_upi_id);
$$;
revoke all on function public.become_mess_owner(text, text, text) from public, anon;
grant execute on function public.become_mess_owner(text, text, text) to authenticated;

-- 8. New messes (fewer than 3 reviews) may hold at most 5 live subscriptions until they earn trust.
create or replace function public.create_pending_subscription(p_plan_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := (select auth.uid());
  v_plan record;
  v_subscription_id uuid;
  v_review_count bigint;
  v_live_count bigint;
  c_trusted_after_reviews constant integer := 3;
  c_new_mess_live_cap constant integer := 5;
begin
  if v_student_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.profiles as profile
    where profile.id = v_student_id and profile.role = 'student'
  ) then
    raise exception 'STUDENT_ROLE_REQUIRED' using errcode = '42501';
  end if;

  select
    plan.id as plan_id, plan.mess_id, plan.name as plan_name,
    plan.billing_mode, plan.entitled_meals, plan.meal_types,
    plan.price_minor, plan.currency_code, mess.upi_id, mess.qr_code_url
  into v_plan
  from public.mess_plans as plan
  join public.messes as mess on mess.id = plan.mess_id
  where plan.id = p_plan_id and plan.is_active = true and mess.status = 'approved'
  for share of plan
  for update of mess;

  if not found then
    raise exception 'PLAN_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  if nullif(btrim(v_plan.upi_id), '') is null
     and nullif(btrim(v_plan.qr_code_url), '') is null then
    raise exception 'MESS_PAYMENT_NOT_CONFIGURED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.subscriptions s
    where s.student_id = v_student_id and s.mess_id = v_plan.mess_id
  ) then
    select count(*) into v_review_count from public.reviews r where r.mess_id = v_plan.mess_id;
    if v_review_count < c_trusted_after_reviews then
      select count(*) into v_live_count
      from public.subscriptions s
      where s.mess_id = v_plan.mess_id
        and (s.status = 'active'
             or (s.status = 'pending' and s.created_at > now() - interval '7 days'));
      if v_live_count >= c_new_mess_live_cap then
        raise exception 'MESS_NEW_SUBSCRIBER_LIMIT' using errcode = 'P0001';
      end if;
    end if;
  end if;

  insert into public.subscriptions (
    student_id, mess_id, plan_id, plan_name, start_date, status,
    billing_mode, entitled_meals, price_minor, currency_code, meal_types
  )
  values (
    v_student_id, v_plan.mess_id, v_plan.plan_id, v_plan.plan_name,
    (now() at time zone 'Asia/Kolkata')::date, 'pending',
    v_plan.billing_mode, v_plan.entitled_meals, v_plan.price_minor,
    v_plan.currency_code, v_plan.meal_types
  )
  on conflict (student_id, mess_id) do nothing
  returning id into v_subscription_id;

  if v_subscription_id is not null then
    return v_subscription_id;
  end if;

  select subscription.id into v_subscription_id
  from public.subscriptions as subscription
  where subscription.student_id = v_student_id
    and subscription.mess_id = v_plan.mess_id
    and subscription.plan_id = v_plan.plan_id
    and subscription.status = 'pending';

  if v_subscription_id is not null then
    return v_subscription_id;
  end if;

  raise exception 'SUBSCRIPTION_ALREADY_EXISTS' using errcode = '23505';
end;
$$;
