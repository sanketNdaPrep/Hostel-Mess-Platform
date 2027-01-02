-- RLS and privilege audit for the Hostel Mess platform.
--
-- Run the whole file as ONE statement against the live database (Supabase MCP execute_sql,
-- the SQL editor, or psql). It acts as a signed-out visitor, two students, two owners and a
-- temporarily promoted admin, then ALWAYS ends with an exception so every change is rolled back.
--
-- Read the result in the error message:
--   RLS_AUDIT total=<n> failed=<m>
-- followed by one line per failed check. `failed=0` means the audit passed.
-- Re-run it after every migration that touches tables, policies, grants or functions.
--
-- Expectation words used below:
--   DENY      the action is blocked (permission denied, or RLS filtered it to zero rows)
--   ERR42501  permission denied / RLS violation
--   ANYERR    any error (function-level authorisation checks)
--   OK        statement runs (any row count)
--   ROWS>0    statement runs and returns / affects at least one row
--   rows=N    exactly N rows

create or replace function pg_temp.probe(q text) returns text language plpgsql as $f$
declare n bigint;
begin
  begin
    -- run the statement for real: wrapping it in count(*) lets the planner drop unused non-volatile calls
    execute q;
    get diagnostics n = row_count;
    return 'rows=' || n;
  exception when others then return 'ERR ' || sqlstate;
  end;
end $f$;

create or replace function pg_temp.dml(q text) returns text language plpgsql as $f$
declare n bigint;
begin
  begin
    execute q;
    get diagnostics n = row_count;
    return 'rows=' || n;
  exception when others then return 'ERR ' || sqlstate;
  end;
end $f$;

create or replace function pg_temp.val(q text) returns text language plpgsql as $f$
declare r text;
begin
  begin
    execute 'select (' || q || ')::text' into r;
    return coalesce(r, 'null');
  exception when others then return 'ERR ' || sqlstate;
  end;
end $f$;

create or replace function pg_temp.chk(name text, actual text, expected text) returns void language plpgsql as $f$
declare ok boolean;
begin
  ok := case
    when expected = 'DENY' then actual in ('rows=0', 'ERR 42501')
    when expected = 'ERR42501' then actual = 'ERR 42501'
    when expected = 'ANYERR' then actual like 'ERR %'
    when expected = 'OK' then actual like 'rows=%'
    when expected = 'ROWS>0' then actual like 'rows=%' and substring(actual from 6)::bigint > 0
    else actual = expected
  end;
  perform set_config('audit.total', (coalesce(nullif(current_setting('audit.total', true), ''), '0')::int + 1)::text, true);
  if not ok then
    perform set_config('audit.fail', (coalesce(nullif(current_setting('audit.fail', true), ''), '0')::int + 1)::text, true);
    perform set_config('audit.report', coalesce(current_setting('audit.report', true), '')
      || 'FAIL ' || name || ' -> got [' || actual || '] wanted [' || expected || E']\n', true);
  end if;
end $f$;

create or replace function pg_temp.act(uid uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $f$;

create or replace function pg_temp.anon() returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $f$;

create or replace function pg_temp.su() returns void language plpgsql as $f$
begin
  reset role;
end $f$;

do $audit$
declare
  v_sub_a uuid; v_stu_a uuid; v_own_a uuid; v_mess_a uuid;
  v_sub_b uuid; v_stu_b uuid; v_own_b uuid; v_mess_b uuid;
  v_ev_a uuid; v_ev_a2 uuid; v_ev_b uuid;
  v_pend uuid; v_pend_own uuid; v_pend_wrong uuid;
  v_admin uuid;
  v_app uuid; v_d1 uuid; v_d2 uuid;
  v_t text;
  v_fn text;
  v_expect text;
  v_uuid uuid := gen_random_uuid();
  v_users uuid[] := '{}';
  v_nm uuid; v_nm_plan uuid;
  v_i int;
begin
  -- ------------------------------------------------------ temporary fixtures
  -- When the database has no two active subscriptions for different students and owners (for
  -- example right after test data was cleared), build throw-away fixtures. They live only in this
  -- transaction: the audit always ends in an exception, which rolls them back.
  if not exists (
    select 1 from public.subscriptions a
    join public.messes ma on ma.id = a.mess_id
    join public.subscriptions b on b.status = 'active' and b.student_id <> a.student_id
    join public.messes mb on mb.id = b.mess_id and mb.owner_id <> ma.owner_id
    where a.status = 'active'
  ) then
    declare
      fx_ids uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
      fx_mess uuid[] := array[gen_random_uuid(), gen_random_uuid()];
      fx_plan uuid[] := array[gen_random_uuid(), gen_random_uuid()];
      fx_i int;
      fx_m text;
    begin
      -- 1,2 = owners; 3,4,5 = students A, B, C(pending); 6 = student with no subscription (admin candidate)
      for fx_i in 1..6 loop
        insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                                raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
        values (fx_ids[fx_i], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
                'audit-fixture-' || fx_i || '@audit.invalid', '', now(),
                '{"provider":"email","providers":["email"]}'::jsonb,
                json_build_object('full_name', 'Audit Fixture ' || fx_i)::jsonb, now(), now());
      end loop;
      update public.profiles set role = 'mess_owner' where id in (fx_ids[1], fx_ids[2]);

      for fx_i in 1..2 loop
        insert into public.messes (id, owner_id, name, status, address_line, city, state, latitude, longitude,
                                   upi_id, phone_number, contact_phone, qr_code_url)
        values (fx_mess[fx_i], fx_ids[fx_i], 'Audit Mess ' || fx_i, 'approved', 'Audit road', 'Ranchi', 'Jharkhand',
                23.3441 + fx_i / 1000.0, 85.3096 + fx_i / 1000.0,
                'audit' || fx_i || '@upi', '900000000' || fx_i, '900000000' || fx_i,
                'https://example.invalid/audit-qr-' || fx_i || '.png');
        foreach fx_m in array array['breakfast', 'lunch', 'dinner'] loop
          insert into public.mess_meal_settings (mess_id, meal_type, cutoff_time, available_days, is_available)
          values (fx_mess[fx_i], fx_m, '23:00', array[1,2,3,4,5,6,7]::smallint[], true);
        end loop;
        insert into public.mess_plans (id, mess_id, name, billing_mode, entitled_meals, meal_types, price_minor)
        values (fx_plan[fx_i], fx_mess[fx_i], 'Audit plan', 'MEAL_COUNTER', 30,
                array['breakfast','lunch','dinner'], 300000);
      end loop;

      -- student A at mess 1, student B at mess 2 (both activated: slots are generated by the trigger),
      -- student C pending at mess 1
      insert into public.subscriptions (student_id, mess_id, plan_id, plan_name, start_date, billing_mode,
                                        entitled_meals, meal_types, price_minor, currency_code, status)
      values (fx_ids[3], fx_mess[1], fx_plan[1], 'Audit plan', current_date, 'MEAL_COUNTER', 30,
              array['breakfast','lunch','dinner'], 300000, 'INR', 'pending'),
             (fx_ids[4], fx_mess[2], fx_plan[2], 'Audit plan', current_date, 'MEAL_COUNTER', 30,
              array['breakfast','lunch','dinner'], 300000, 'INR', 'pending'),
             (fx_ids[5], fx_mess[1], fx_plan[1], 'Audit plan', current_date, 'MEAL_COUNTER', 30,
              array['breakfast','lunch','dinner'], 300000, 'INR', 'pending');
      update public.subscriptions set status = 'active' where student_id in (fx_ids[3], fx_ids[4]);
      perform set_config('audit.fixtures', '1', true);
    end;
  end if;

  -- ---------------------------------------------------------------- actors
  select a.id, a.student_id, ma.owner_id, ma.id, b.id, b.student_id, mb.owner_id, mb.id
    into v_sub_a, v_stu_a, v_own_a, v_mess_a, v_sub_b, v_stu_b, v_own_b, v_mess_b
  from public.subscriptions a
  join public.messes ma on ma.id = a.mess_id
  join public.subscriptions b on b.status = 'active' and b.student_id <> a.student_id
  join public.messes mb on mb.id = b.mess_id and mb.owner_id <> ma.owner_id
  where a.status = 'active'
  limit 1;

  if v_sub_a is null then
    raise exception E'RLS_AUDIT total=0 failed=1\nFAIL setup -> need two active subscriptions with different students and owners';
  end if;

  select e.id into v_ev_a from public.meal_ledger_events e where e.subscription_id = v_sub_a limit 1;
  select e.id into v_ev_a2 from public.meal_ledger_events e where e.subscription_id = v_sub_a and e.id <> v_ev_a limit 1;
  select e.id into v_ev_b from public.meal_ledger_events e where e.subscription_id = v_sub_b limit 1;

  select s.id, m.owner_id into v_pend, v_pend_own
  from public.subscriptions s join public.messes m on m.id = s.mess_id
  where s.status = 'pending' limit 1;
  v_pend_wrong := case when v_pend_own = v_own_a then v_own_b else v_own_a end;

  select p.id into v_admin from public.profiles p
  where p.role = 'student' and p.id not in (v_stu_a, v_stu_b)
    and not exists (select 1 from public.subscriptions s where s.student_id = p.id)
  limit 1;

  -- ------------------------------------------------ E. structure (as superuser)
  perform pg_temp.chk('every public table has RLS',
    pg_temp.probe($q$select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity$q$), 'rows=0');
  perform pg_temp.chk('anon has no write/ref/trigger privileges on public tables',
    pg_temp.probe($q$select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      cross join unnest(array['insert','update','delete','truncate','references','trigger']) p(priv)
      where n.nspname='public' and c.relkind in ('r','p') and has_table_privilege('anon', c.oid, p.priv)$q$), 'rows=0');
  perform pg_temp.chk('anon has no column-level write privileges',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and grantee='anon' and privilege_type in ('INSERT','UPDATE')$q$), 'rows=0');
  perform pg_temp.chk('anon table-level SELECT only on public listing tables',
    pg_temp.probe($q$select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind in ('r','p') and has_table_privilege('anon', c.oid, 'select')
        and c.relname not in ('mess_plans','mess_meal_settings','mess_weekly_menu','mess_photos','mess_dish_photos')$q$), 'rows=0');
  perform pg_temp.chk('anon cannot read mess payment/contact columns',
    pg_temp.probe($q$select 1 from unnest(array['upi_id','phone_number','contact_phone','qr_code_url']) c
      where has_column_privilege('anon', 'public.messes', c, 'select')$q$), 'rows=0');
  perform pg_temp.chk('map pin precision: anon may read it, nobody can write it through the API',
    pg_temp.probe($q$select 1 where not has_column_privilege('anon', 'public.messes', 'location_precision', 'select')
      or has_column_privilege('anon', 'public.messes', 'location_precision', 'update')
      or has_column_privilege('authenticated', 'public.messes', 'location_precision', 'update')
      or has_column_privilege('authenticated', 'public.messes', 'location_precision', 'insert')$q$), 'rows=0');
  perform pg_temp.chk('precision trigger function is not executable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and p.proname='reset_location_precision'
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('search index: RLS on, API roles cannot write, anon cannot read',
    pg_temp.probe($q$select 1 from pg_class c where c.oid = 'public.mess_search_index'::regclass
      and (not c.relrowsecurity
        or has_table_privilege('anon', c.oid, 'select')
        or has_any_column_privilege('anon', c.oid, 'select')
        or has_table_privilege('authenticated', c.oid, 'insert')
        or has_table_privilege('authenticated', c.oid, 'update')
        or has_table_privilege('authenticated', c.oid, 'delete')
        or not has_table_privilege('authenticated', c.oid, 'select'))$q$), 'rows=0');
  perform pg_temp.chk('search index holds no phone or payment column',
    pg_temp.probe($q$select 1 from information_schema.columns where table_schema='public' and table_name='mess_search_index'
      and (column_name ilike '%phone%' or column_name ilike '%upi%' or column_name ilike '%qr%')$q$), 'rows=0');
  perform pg_temp.chk('search maintenance and dish parsing functions are not executable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and p.proname in ('refresh_mess_search','trg_refresh_mess_search','extract_dishes')
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('search functions: signed-in only, never anon',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname in ('search_messes','search_suggestions')
        and (has_function_privilege('anon', p.oid, 'execute') or not has_function_privilege('authenticated', p.oid, 'execute')
             or p.prosecdef)$q$), 'rows=0');
  perform pg_temp.chk('authenticated has no delete/truncate/references/trigger except menu and push',
    pg_temp.probe($q$select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      cross join unnest(array['delete','truncate','references','trigger']) p(priv)
      where n.nspname='public' and c.relkind in ('r','p') and has_table_privilege('authenticated', c.oid, p.priv)
        and c.relname not in ('mess_weekly_menu','push_subscriptions','mess_photos','mess_dish_photos')$q$), 'rows=0');
  perform pg_temp.chk('ledger tables are not writable by API roles',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name in ('meal_ledger','meal_ledger_events')
        and grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE')$q$), 'rows=0');
  perform pg_temp.chk('profiles: only full_name is updatable, nothing insertable',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name='profiles' and grantee='authenticated'
        and ((privilege_type='UPDATE' and column_name <> 'full_name') or privilege_type='INSERT')$q$), 'rows=0');
  perform pg_temp.chk('subscriptions: only status/updated_at updatable, nothing insertable',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name='subscriptions' and grantee='authenticated'
        and ((privilege_type='UPDATE' and column_name not in ('status','updated_at')) or privilege_type='INSERT')$q$), 'rows=0');
  perform pg_temp.chk('messes: owners cannot update owner/status/payment columns',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name='messes' and grantee='authenticated' and privilege_type='UPDATE'
        and column_name in ('owner_id','status','upi_id','qr_code_url','phone_number')$q$), 'rows=0');
  perform pg_temp.chk('disputes: no direct insert/update for API roles',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name='disputes' and grantee in ('anon','authenticated')
        and privilege_type in ('INSERT','UPDATE')$q$), 'rows=0');
  perform pg_temp.chk('no public SECURITY DEFINER function is executable by anon',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')$q$), 'rows=0');
  perform pg_temp.chk('reminder/internal functions are service-role only',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','private') and p.proname in ('get_meal_reminder_vapid_private_key','validate_meal_reminder_cron_secret',
        'claim_meal_reminder_delivery','mark_meal_reminder_delivery','get_due_meal_reminder_recipients','handle_new_user','rls_auto_enable',
        'generate_slots_on_activation','generate_subscription_slots','top_up_active_subscription_slots')
        and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('authenticated SECURITY DEFINER functions are the reviewed allowlist',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')
        and p.proname not in ('toggle_meal_pause','create_pending_subscription','admin_list_open_disputes','admin_list_pending_owner_applications',
          'admin_approve_owner_application','admin_resolve_dispute_for_student','admin_resolve_dispute_for_owner')$q$), 'rows=0');
  perform pg_temp.chk('no private function is executable by anon',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and has_function_privilege('anon', p.oid, 'execute')$q$), 'rows=0');
  perform pg_temp.chk('every SECURITY DEFINER function pins search_path',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','private') and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$q$), 'rows=0');
  perform pg_temp.chk('internal generators are not callable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and p.proname in ('generate_subscription_slots','top_up_active_subscription_slots','generate_slots_on_activation','sync_mess_location_geog')
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('auto-approval and trust internals are not callable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and p.proname in ('mess_listing_gaps','try_auto_approve_mess','trg_auto_approve_mess','evaluate_mess_trust','trg_reviews_evaluate_trust')
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('mess status check allows suspended',
    pg_temp.probe($q$select 1 from pg_constraint where conname='messes_status_check' and pg_get_constraintdef(oid) like '%suspended%'$q$), 'rows=1');
  perform pg_temp.chk('become_mess_owner, listing-gaps and push-save wrappers are SECURITY INVOKER',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname in ('become_mess_owner','get_mess_listing_gaps','save_push_subscription') and p.prosecdef$q$), 'rows=0');
  perform pg_temp.chk('no policy trusts user-editable metadata',
    pg_temp.probe($q$select 1 from pg_policies
      where coalesce(qual,'') || coalesce(with_check,'') ilike any (array['%user_metadata%','%raw_user_meta_data%'])$q$), 'rows=0');
  perform pg_temp.chk('subscriptions has no stored end_date',
    pg_temp.probe($q$select 1 from information_schema.columns
      where table_schema='public' and table_name='subscriptions' and column_name='end_date'$q$), 'rows=0');
  perform pg_temp.chk('QR bucket restricts size and mime types',
    pg_temp.probe($q$select 1 from storage.buckets where id='mess-payment-qr'
      and (file_size_limit is null or allowed_mime_types is null)$q$), 'rows=0');
  perform pg_temp.chk('no other public bucket exists',
    pg_temp.probe($q$select 1 from storage.buckets where public and id not in ('mess-payment-qr', 'mess-photos')$q$), 'rows=0');

  -- ----------------------------------------------------------- A. signed out
  perform pg_temp.anon();
  foreach v_t in array array['profiles','subscriptions','meal_ledger','meal_ledger_events','disputes','reviews',
                              'push_subscriptions','owner_applications','meal_reminder_deliveries'] loop
    perform pg_temp.chk('anon select ' || v_t, pg_temp.probe('select 1 from public.' || v_t), 'ERR42501');
  end loop;
  perform pg_temp.chk('anon select mess_search_index', pg_temp.probe('select 1 from public.mess_search_index'), 'ERR42501');
  perform pg_temp.chk('anon cannot call search_messes', pg_temp.probe($q$select * from public.search_messes('thali')$q$), 'ERR42501');
  perform pg_temp.chk('anon cannot call search_suggestions', pg_temp.probe($q$select * from public.search_suggestions('chi')$q$), 'ERR42501');
  perform pg_temp.chk('anon reads approved mess listing', pg_temp.probe($q$select id, name from public.messes where status='approved'$q$), 'ROWS>0');
  foreach v_t in array array['upi_id','phone_number','contact_phone','qr_code_url'] loop
    perform pg_temp.chk('anon select messes.' || v_t, pg_temp.probe('select ' || v_t || ' from public.messes'), 'ERR42501');
  end loop;
  perform pg_temp.chk('anon select * from messes', pg_temp.probe('select * from public.messes'), 'ERR42501');
  -- Ranchi directory: signed-out visitors may read listings but never the phone column
  perform pg_temp.chk('anon cannot select directory_listings.phone', pg_temp.probe('select phone from public.directory_listings'), 'ERR42501');
  perform pg_temp.chk('anon select * from directory_listings', pg_temp.probe('select * from public.directory_listings'), 'ERR42501');
  perform pg_temp.chk('anon reads published directory listings without phone',
    pg_temp.probe('select id, name, zone, area, address, listed_rating, timings, maps_url from public.directory_listings'), 'ROWS>0');
  perform pg_temp.chk('anon cannot write directory_listings', pg_temp.dml('update public.directory_listings set name = name'), 'ERR42501');
  perform pg_temp.chk('anon reads active plans', pg_temp.probe('select 1 from public.mess_plans'), 'ROWS>0');
  perform pg_temp.chk('anon reads meal settings', pg_temp.probe('select 1 from public.mess_meal_settings'), 'ROWS>0');
  perform pg_temp.chk('anon reads weekly menu', pg_temp.probe('select 1 from public.mess_weekly_menu'), 'OK');
  perform pg_temp.chk('anon cannot insert mess', pg_temp.dml(format('insert into public.messes (owner_id, name) values (%L, ''x'')', v_own_a)), 'ERR42501');
  perform pg_temp.chk('anon cannot update mess', pg_temp.dml('update public.messes set name = name'), 'ERR42501');
  perform pg_temp.chk('anon cannot delete mess', pg_temp.dml('delete from public.messes'), 'ERR42501');
  perform pg_temp.chk('anon cannot insert plan', pg_temp.dml(format('insert into public.mess_plans (mess_id, name, billing_mode, entitled_meals, price_minor) values (%L, ''Audit plan'', ''MEAL_COUNTER'', 1, 1)', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('anon cannot run slot generator', pg_temp.probe(format('select private.generate_subscription_slots(%L, 14)', v_sub_a)), 'ANYERR');
  foreach v_fn in array array[
    format('public.toggle_meal_pause(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.mark_meal_served(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.mark_meal_not_served(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.create_pending_subscription(%L)', v_uuid),
    format('public.activate_pending_subscription(%L, %L, %L)', v_uuid, v_uuid, v_uuid),
    'public.admin_list_open_disputes()',
    'public.admin_list_pending_owner_applications()',
    format('public.admin_approve_owner_application(%L, %L)', v_uuid, v_uuid),
    format('public.admin_resolve_dispute_for_student(%L)', v_uuid),
    format('public.admin_resolve_dispute_for_owner(%L)', v_uuid),
    format('public.save_mess_payment_details(%L, ''a@b'', ''1234567890'', null)', v_mess_a),
    format('public.save_mess_coordinates(%L, 1, 1)', v_mess_a),
    'public.nearby_messes(12.9, 77.6, 5)',
    format('public.get_mess_rating_summary(array[%L]::uuid[])', v_mess_a),
    'public.get_top_rated_approved_messes(0, 5)'
  ] loop
    perform pg_temp.chk('anon rpc ' || split_part(v_fn, '(', 1), pg_temp.probe('select ' || v_fn), 'ERR42501');
  end loop;
  perform pg_temp.chk('anon cannot upload to QR bucket',
    pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', %L)', v_own_a || '/' || v_mess_a || '/q.png')), 'ERR42501');

  -- ------------------------------------------------------------- B. student A
  perform pg_temp.su();
  insert into public.push_subscriptions (student_id, endpoint, p256dh, auth)
    values (v_stu_b, 'https://push.example.invalid/student-b', 'p256dh-student-b-key-material', 'auth-student-b');
  insert into public.push_subscriptions (student_id, endpoint, p256dh, auth)
    values (v_stu_b, 'https://push.example.invalid/student-b-shared', 'p256dh-student-b-key-material', 'auth-student-b');
  perform pg_temp.act(v_stu_a);

  perform pg_temp.chk('signed-in student reads directory phone numbers', pg_temp.probe('select phone from public.directory_listings where phone is not null'), 'ROWS>0');
  perform pg_temp.chk('student can search messes', pg_temp.probe($q$select * from public.search_messes('thali')$q$), 'ROWS>0');
  perform pg_temp.chk('student search tolerates a typo', pg_temp.probe($q$select * from public.search_messes('chiken thali')$q$), 'ROWS>0');
  perform pg_temp.chk('student gets suggestions', pg_temp.probe($q$select * from public.search_suggestions('chi')$q$), 'ROWS>0');
  perform pg_temp.chk('search rejects an invalid diet filter', pg_temp.probe($q$select * from public.search_messes('thali', 'vegan')$q$), 'ANYERR');
  perform pg_temp.chk('student cannot write the search index', pg_temp.dml($q$update public.mess_search_index set name = name$q$), 'DENY');
  perform pg_temp.chk('student cannot write directory_listings', pg_temp.dml('update public.directory_listings set name = name'), 'DENY');
  perform pg_temp.chk('student sees only own subscriptions', pg_temp.probe(format('select 1 from public.subscriptions where student_id <> %L', v_stu_a)), 'rows=0');
  perform pg_temp.chk('student sees own subscription', pg_temp.probe(format('select 1 from public.subscriptions where id = %L', v_sub_a)), 'ROWS>0');
  perform pg_temp.chk('student cannot read other subscription by id', pg_temp.probe(format('select 1 from public.subscriptions where id = %L', v_sub_b)), 'rows=0');
  perform pg_temp.chk('student sees only own ledger events', pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id <> %L', v_sub_a)), 'rows=0');
  perform pg_temp.chk('student sees own ledger events', pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id = %L', v_sub_a)), 'ROWS>0');
  perform pg_temp.chk('student sees only own profile', pg_temp.probe(format('select 1 from public.profiles where id <> %L', v_stu_a)), 'rows=0');
  perform pg_temp.chk('student cannot self-promote role', pg_temp.dml(format('update public.profiles set role = ''admin'' where id = %L', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student cannot promote to owner', pg_temp.dml(format('update public.profiles set role = ''mess_owner'' where id = %L', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student can rename self', pg_temp.dml(format('update public.profiles set full_name = full_name where id = %L', v_stu_a)), 'rows=1');
  perform pg_temp.chk('student cannot rename others', pg_temp.dml(format('update public.profiles set full_name = ''x'' where id = %L', v_stu_b)), 'DENY');
  perform pg_temp.chk('student cannot insert profile', pg_temp.dml(format('insert into public.profiles (id, role) values (%L, ''admin'')', v_uuid)), 'ERR42501');
  perform pg_temp.chk('student cannot delete profile', pg_temp.dml(format('delete from public.profiles where id = %L', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student cannot activate own subscription', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_sub_a)), 'DENY');
  perform pg_temp.chk('student cannot change entitlement', pg_temp.dml(format('update public.subscriptions set entitled_meals = 999 where id = %L', v_sub_a)), 'ERR42501');
  perform pg_temp.chk('student cannot insert subscription', pg_temp.dml(format('insert into public.subscriptions (student_id, mess_id) values (%L, %L)', v_stu_a, v_mess_b)), 'ERR42501');
  perform pg_temp.chk('student cannot delete subscription', pg_temp.dml(format('delete from public.subscriptions where id = %L', v_sub_a)), 'ERR42501');
  perform pg_temp.chk('student cannot write the rejection reason column', pg_temp.dml(format('update public.subscriptions set rejection_reason = ''x'' where id = %L', v_sub_a)), 'ERR42501');
  perform pg_temp.chk('student cannot insert ledger event', pg_temp.dml(format('insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id) values (%L, current_date, ''lunch'', ''STUDENT_PAUSED'', %L)', v_sub_a, v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student cannot update ledger event', pg_temp.dml('update public.meal_ledger_events set notes = ''x'''), 'ERR42501');
  perform pg_temp.chk('student cannot delete ledger event', pg_temp.dml('delete from public.meal_ledger_events'), 'ERR42501');
  perform pg_temp.chk('student cannot write legacy ledger', pg_temp.dml(format('insert into public.meal_ledger (subscription_id) values (%L)', v_sub_a)), 'ERR42501');
  if v_ev_a is not null then
    perform pg_temp.chk('student cannot insert dispute directly', pg_temp.dml(format('insert into public.disputes (ledger_event_id, raised_by, reason) values (%L, %L, ''a long enough reason'')', v_ev_a, v_stu_a)), 'ERR42501');
  end if;
  perform pg_temp.chk('student cannot create mess', pg_temp.dml(format('insert into public.messes (owner_id, name, status) values (%L, ''x'', ''pending'')', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student cannot edit mess', pg_temp.dml(format('update public.messes set name = ''x'' where id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot create plan', pg_temp.dml(format('insert into public.mess_plans (mess_id, name, billing_mode, entitled_meals, price_minor) values (%L, ''Audit plan'', ''MEAL_COUNTER'', 1, 1)', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('student cannot edit plan', pg_temp.dml(format('update public.mess_plans set price_minor = 1 where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot edit meal settings', pg_temp.dml(format('update public.mess_meal_settings set is_available = false where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot create meal settings', pg_temp.dml(format('insert into public.mess_meal_settings (mess_id, meal_type, cutoff_time) values (%L, ''lunch'', ''10:00'')', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('student cannot create menu', pg_temp.dml(format('insert into public.mess_weekly_menu (mess_id, day_of_week, meal_type) values (%L, 1, ''lunch'')', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('student cannot delete menu', pg_temp.dml(format('delete from public.mess_weekly_menu where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student reads payment details of listings', pg_temp.probe($q$select upi_id, phone_number, qr_code_url from public.messes where status='approved'$q$), 'ROWS>0');
  perform pg_temp.chk('student owner_application for someone else', pg_temp.dml(format('insert into public.owner_applications (user_id, mess_name, phone_number, upi_id) values (%L, ''Audit mess'', ''1234567890'', ''a@b'')', v_stu_b)), 'ERR42501');
  perform pg_temp.chk('student owner_application pre-approved', pg_temp.dml(format('insert into public.owner_applications (user_id, mess_name, phone_number, upi_id, status) values (%L, ''Audit mess'', ''1234567890'', ''a@b'', ''approved'')', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('student owner_application own pending', pg_temp.dml(format('insert into public.owner_applications (user_id, mess_name, phone_number, upi_id) values (%L, ''Audit mess'', ''1234567890'', ''a@b'')', v_stu_a)), 'rows=1');
  perform pg_temp.chk('student reads own application', pg_temp.probe(format('select 1 from public.owner_applications where user_id = %L', v_stu_a)), 'ROWS>0');
  perform pg_temp.chk('student cannot read others applications', pg_temp.probe(format('select 1 from public.owner_applications where user_id <> %L', v_stu_a)), 'rows=0');
  perform pg_temp.chk('student cannot edit application', pg_temp.dml('update public.owner_applications set status = ''approved'''), 'ERR42501');
  perform pg_temp.chk('student cannot delete application', pg_temp.dml('delete from public.owner_applications'), 'ERR42501');
  perform pg_temp.chk('student review as someone else', pg_temp.dml(format('insert into public.reviews (student_id, mess_id, rating) values (%L, %L, 5)', v_stu_b, v_mess_b)), 'ERR42501');
  perform pg_temp.chk('student cannot read others reviews', pg_temp.probe(format('select 1 from public.reviews where student_id <> %L', v_stu_a)), 'rows=0');
  -- push notifications (same statement shape PostgREST sends for an upsert)
  v_expect := 'insert into public.push_subscriptions (student_id, endpoint, p256dh, auth, expiration_time, updated_at) values (%L, %L, ''p256dh-student-a-key-material'', ''auth-student-a'', null, now()) '
           || 'on conflict (endpoint) do update set student_id = excluded.student_id, endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, expiration_time = excluded.expiration_time, updated_at = excluded.updated_at';
  perform pg_temp.chk('student saves push subscription', pg_temp.dml(format(v_expect, v_stu_a, 'https://push.example.invalid/student-a')), 'rows=1');
  perform pg_temp.chk('student re-saves push subscription (upsert)', pg_temp.dml(format(v_expect, v_stu_a, 'https://push.example.invalid/student-a')), 'rows=1');
  perform pg_temp.chk('student cannot take over another endpoint', pg_temp.dml(format(v_expect, v_stu_a, 'https://push.example.invalid/student-b')), 'DENY');
  -- shared device: the validated function may move an endpoint to the signed-in student
  perform pg_temp.chk('save_push_subscription moves a shared-device endpoint to the caller', pg_temp.val(format('public.save_push_subscription(%L, ''p256dh-student-a-key-material'', ''auth-student-a'', null)', 'https://push.example.invalid/student-b-shared')), 'true');
  perform pg_temp.chk('moved endpoint now belongs to the caller', pg_temp.probe(format('select 1 from public.push_subscriptions where endpoint = %L and student_id = %L', 'https://push.example.invalid/student-b-shared', v_stu_a)), 'ROWS>0');
  perform pg_temp.chk('previous owner no longer holds the moved endpoint', pg_temp.probe(format('select 1 from public.push_subscriptions where endpoint = %L and student_id <> %L', 'https://push.example.invalid/student-b-shared', v_stu_a)), 'rows=0');
  perform pg_temp.chk('save_push_subscription rejects http endpoint', pg_temp.val('public.save_push_subscription(''http://push.example.invalid/x'', ''p256dh-student-a-key-material'', ''auth-student-a'', null)'), 'ERR 22023');
  perform pg_temp.chk('save_push_subscription rejects short keys', pg_temp.val('public.save_push_subscription(''https://push.example.invalid/x'', ''short'', ''auth-student-a'', null)'), 'ERR 22023');
  perform pg_temp.chk('student cannot save push for someone else', pg_temp.dml(format(v_expect, v_stu_b, 'https://push.example.invalid/other')), 'ERR42501');
  perform pg_temp.chk('student reads only own push rows', pg_temp.probe(format('select id, student_id, endpoint from public.push_subscriptions where student_id <> %L', v_stu_a)), 'rows=0');
  perform pg_temp.chk('student sees own push row', pg_temp.probe(format('select id, student_id, endpoint from public.push_subscriptions where student_id = %L', v_stu_a)), 'ROWS>0');
  perform pg_temp.chk('student cannot delete others push', pg_temp.dml(format('delete from public.push_subscriptions where student_id = %L', v_stu_b)), 'DENY');
  perform pg_temp.chk('student removes own push', pg_temp.dml(format('delete from public.push_subscriptions where student_id = %L and endpoint = %L', v_stu_a, 'https://push.example.invalid/student-a')), 'rows=1');
  perform pg_temp.chk('student cannot read reminder log', pg_temp.probe('select 1 from public.meal_reminder_deliveries'), 'ERR42501');
  perform pg_temp.chk('student cannot write reminder log', pg_temp.dml('delete from public.meal_reminder_deliveries'), 'ERR42501');
  perform pg_temp.chk('student cannot run slot generator', pg_temp.probe(format('select private.generate_subscription_slots(%L, 14)', v_sub_a)), 'ANYERR');
  perform pg_temp.chk('student cannot read VAPID private key', pg_temp.probe('select public.get_meal_reminder_vapid_private_key()'), 'ANYERR');
  perform pg_temp.chk('student cannot upload QR', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', %L)', v_stu_a || '/' || v_mess_a || '/q.png')), 'ERR42501');
  perform pg_temp.chk('student rating summary works', pg_temp.probe(format('select * from public.get_mess_rating_summary(array[%L]::uuid[])', v_mess_a)), 'OK');
  perform pg_temp.chk('student discovery list works', pg_temp.probe('select * from public.get_top_rated_approved_messes(0, 5)'), 'ROWS>0');
  perform pg_temp.chk('student nearby search works', pg_temp.probe('select * from public.nearby_messes(12.9, 77.6, 5)'), 'OK');
  perform pg_temp.chk('student cannot save payment details', pg_temp.val(format('public.save_mess_payment_details(%L, ''audit@upi'', ''9999999999'', null)', v_mess_a)), 'false');
  perform pg_temp.chk('student cannot move a mess pin', pg_temp.val(format('public.save_mess_coordinates(%L, 10, 10)', v_mess_a)), 'false');
  foreach v_fn in array array[
    format('public.mark_meal_served(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.mark_meal_not_served(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.activate_pending_subscription(%L, %L, %L)', v_uuid, v_stu_a, v_uuid),
    'public.admin_list_open_disputes()',
    'public.admin_list_pending_owner_applications()',
    format('public.admin_approve_owner_application(%L, %L)', v_stu_a, v_uuid),
    format('public.admin_resolve_dispute_for_student(%L)', v_uuid),
    format('public.admin_resolve_dispute_for_owner(%L)', v_uuid),
    format('public.toggle_meal_pause(%L, current_date, ''lunch'', %L)', v_sub_b, v_uuid)
  ] loop
    perform pg_temp.chk('student rpc rejected: ' || split_part(v_fn, '(', 1), pg_temp.probe('select ' || v_fn), 'ANYERR');
  end loop;

  -- -------------------------------------------------------------- C. owner A
  perform pg_temp.act(v_own_a);
  perform pg_temp.chk('owner sees only own mess subscriptions', pg_temp.probe(format('select 1 from public.subscriptions where mess_id <> %L', v_mess_a)), 'rows=0');
  perform pg_temp.chk('owner sees own mess subscriptions', pg_temp.probe(format('select 1 from public.subscriptions where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('owner cannot read other mess events', pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id = %L', v_sub_b)), 'rows=0');
  perform pg_temp.chk('owner sees own mess events', pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id = %L', v_sub_a)), 'ROWS>0');
  perform pg_temp.chk('owner sees own student profile', pg_temp.probe(format('select 1 from public.profiles where id = %L', v_stu_a)), 'rows=1');
  perform pg_temp.chk('owner cannot read other mess student', pg_temp.probe(format('select 1 from public.profiles where id = %L and not exists (select 1 from public.subscriptions s where s.student_id = profiles.id and s.mess_id = %L)', v_stu_b, v_mess_a)), 'rows=0');
  perform pg_temp.chk('owner cannot read other owner profile', pg_temp.probe(format('select 1 from public.profiles where id = %L', v_own_b)), 'rows=0');
  perform pg_temp.chk('owner cannot self-promote', pg_temp.dml(format('update public.profiles set role = ''admin'' where id = %L', v_own_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot rename a student', pg_temp.dml(format('update public.profiles set full_name = ''x'' where id = %L', v_stu_a)), 'DENY');
  perform pg_temp.chk('owner edits own mess', pg_temp.dml(format('update public.messes set name = name where id = %L', v_mess_a)), 'rows=1');
  perform pg_temp.chk('owner cannot edit other mess', pg_temp.dml(format('update public.messes set name = name where id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot approve own mess', pg_temp.dml(format('update public.messes set status = ''approved'' where id = %L', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot transfer mess', pg_temp.dml(format('update public.messes set owner_id = %L where id = %L', v_own_b, v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot set UPI directly', pg_temp.dml(format('update public.messes set upi_id = ''x@y'' where id = %L', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot set QR url directly', pg_temp.dml(format('update public.messes set qr_code_url = ''x'' where id = %L', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner can create own pending mess', pg_temp.dml(format('insert into public.messes (owner_id, name, status) values (%L, ''Audit second mess'', ''pending'')', v_own_a)), 'rows=1');
  perform pg_temp.chk('owner cannot create approved mess', pg_temp.dml(format('insert into public.messes (owner_id, name, status) values (%L, ''x'', ''approved'')', v_own_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot create mess for another owner', pg_temp.dml(format('insert into public.messes (owner_id, name, status) values (%L, ''x'', ''pending'')', v_own_b)), 'ERR42501');
  perform pg_temp.chk('owner cannot delete mess', pg_temp.dml(format('delete from public.messes where id = %L', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner edits own plan', pg_temp.dml(format('update public.mess_plans set name = name where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('owner cannot edit other plan', pg_temp.dml(format('update public.mess_plans set name = name where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot add plan to other mess', pg_temp.dml(format('insert into public.mess_plans (mess_id, name, billing_mode, entitled_meals, price_minor) values (%L, ''Audit plan'', ''MEAL_COUNTER'', 1, 1)', v_mess_b)), 'ERR42501');
  perform pg_temp.chk('owner edits own meal settings', pg_temp.dml(format('update public.mess_meal_settings set is_available = is_available where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('owner cannot edit other meal settings', pg_temp.dml(format('update public.mess_meal_settings set is_available = false where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot add settings to other mess', pg_temp.dml(format('insert into public.mess_meal_settings (mess_id, meal_type, cutoff_time) values (%L, ''lunch'', ''10:00'')', v_mess_b)), 'ERR42501');
  perform pg_temp.chk('owner cannot add menu to other mess', pg_temp.dml(format('insert into public.mess_weekly_menu (mess_id, day_of_week, meal_type) values (%L, 1, ''lunch'')', v_mess_b)), 'ERR42501');
  perform pg_temp.chk('owner cannot delete other menu', pg_temp.dml(format('delete from public.mess_weekly_menu where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot change plan name on subscription', pg_temp.dml(format('update public.subscriptions set plan_name = ''x'' where id = %L', v_sub_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot end an active subscription', pg_temp.dml(format('update public.subscriptions set status = ''ended'' where id = %L', v_sub_a)), 'DENY');
  perform pg_temp.chk('owner cannot write the rejection reason column directly', pg_temp.dml(format('update public.subscriptions set rejection_reason = ''x'' where id = %L', v_sub_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot touch other mess subscription', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_sub_b)), 'DENY');
  perform pg_temp.chk('owner cannot insert ledger event', pg_temp.dml(format('insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id) values (%L, current_date, ''lunch'', ''OWNER_MARKED_SERVED'', %L)', v_sub_a, v_own_a)), 'ERR42501');
  if v_ev_a is not null then
    perform pg_temp.chk('owner cannot insert dispute directly', pg_temp.dml(format('insert into public.disputes (ledger_event_id, raised_by, reason) values (%L, %L, ''a long enough reason'')', v_ev_a, v_own_a)), 'ERR42501');
  end if;
  perform pg_temp.chk('owner cannot read applications', pg_temp.probe('select 1 from public.owner_applications'), 'rows=0');
  perform pg_temp.chk('owner cannot apply for someone else', pg_temp.dml(format('insert into public.owner_applications (user_id, mess_name, phone_number, upi_id) values (%L, ''Audit mess'', ''1234567890'', ''a@b'')', v_stu_a)), 'ERR42501');
  perform pg_temp.chk('owner can use save_push_subscription (payment alerts)', pg_temp.val('public.save_push_subscription(''https://push.example.invalid/o2'', ''p256dh-owner-key-material'', ''auth-owner-key'', null)'), 'true');
  perform pg_temp.chk('owner cannot save push subscription', pg_temp.dml(format('insert into public.push_subscriptions (student_id, endpoint, p256dh, auth) values (%L, ''https://push.example.invalid/o'', ''p256dh-owner-key-material'', ''auth-owner'')', v_own_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot review', pg_temp.dml(format('insert into public.reviews (student_id, mess_id, rating) values (%L, %L, 5)', v_own_a, v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot read reviewer rows', pg_temp.probe('select 1 from public.reviews'), 'rows=0');
  perform pg_temp.chk('owner uploads QR to own folder', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', %L)', v_own_a || '/' || v_mess_a || '/q.png')), 'rows=1');
  perform pg_temp.chk('owner cannot upload to other owner folder', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', %L)', v_own_b || '/' || v_mess_b || '/q.png')), 'ERR42501');
  perform pg_temp.chk('owner cannot upload under other mess id', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', %L)', v_own_a || '/' || v_mess_b || '/q.png')), 'ERR42501');
  perform pg_temp.chk('owner cannot upload to bucket root', pg_temp.dml('insert into storage.objects (bucket_id, name) values (''mess-payment-qr'', ''q.png'')'), 'ERR42501');
  perform pg_temp.chk('owner saves payment details on own mess', pg_temp.val(format('public.save_mess_payment_details(%L, ''audit@upi'', ''9999999999'', null)', v_mess_a)), 'true');
  perform pg_temp.chk('payment details were stored', pg_temp.probe(format('select 1 from public.messes where id = %L and upi_id = ''audit@upi'' and phone_number = ''9999999999''', v_mess_a)), 'rows=1');
  perform pg_temp.chk('owner payment save rejects bad UPI id', pg_temp.val(format('public.save_mess_payment_details(%L, ''not a upi'', ''9999999999'', null)', v_mess_a)), 'ERR 22023');
  perform pg_temp.chk('owner payment save rejects http QR url', pg_temp.val(format('public.save_mess_payment_details(%L, ''audit@upi'', ''9999999999'', ''http://x.example'')', v_mess_a)), 'ERR 22023');
  perform pg_temp.chk('owner cannot save payment details on other mess', pg_temp.val(format('public.save_mess_payment_details(%L, ''audit@upi'', ''9999999999'', null)', v_mess_b)), 'false');
  perform pg_temp.chk('owner can move own mess pin', pg_temp.val(format('public.save_mess_coordinates(%L, 12.5, 77.5)', v_mess_a)), 'true');
  perform pg_temp.chk('owner cannot move other mess pin', pg_temp.val(format('public.save_mess_coordinates(%L, 12.5, 77.5)', v_mess_b)), 'false');
  foreach v_fn in array array[
    format('public.toggle_meal_pause(%L, current_date, ''lunch'', %L)', v_sub_a, v_uuid),
    format('public.mark_meal_served(%L, current_date, ''lunch'', %L)', v_sub_b, v_uuid),
    format('public.mark_meal_not_served(%L, current_date, ''lunch'', %L)', v_sub_b, v_uuid),
    format('public.create_pending_subscription(%L)', v_uuid),
    'public.admin_list_open_disputes()',
    'public.admin_list_pending_owner_applications()',
    format('public.admin_approve_owner_application(%L, %L)', v_stu_a, v_uuid),
    format('public.admin_resolve_dispute_for_student(%L)', v_uuid),
    format('public.admin_resolve_dispute_for_owner(%L)', v_uuid)
  ] loop
    perform pg_temp.chk('owner rpc rejected: ' || split_part(v_fn, '(', 1), pg_temp.probe('select ' || v_fn), 'ANYERR');
  end loop;
  perform pg_temp.chk('owner reads payment details of listings', pg_temp.probe($q$select upi_id, phone_number, qr_code_url from public.messes where status='approved'$q$), 'ROWS>0');

  -- pending activation: wrong owner first, then the rightful owner (also fires slot generation)
  if v_pend is not null then
    perform pg_temp.act(v_pend_wrong);
    perform pg_temp.chk('other owner cannot activate pending subscription', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_pend)), 'DENY');
    perform pg_temp.act(v_pend_own);
    perform pg_temp.chk('owner activates own pending subscription', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_pend)), 'rows=1');
    perform pg_temp.su();
    perform pg_temp.chk('activation generated meal slots',
      pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id = %L and event_type = ''SCHEDULED''', v_pend)), 'ROWS>0');
    perform pg_temp.act(v_pend_own);
    perform pg_temp.chk('owner cannot re-activate or reopen', pg_temp.dml(format('update public.subscriptions set status = ''pending'' where id = %L', v_pend)), 'DENY');
  end if;

  -- ----------------------------------------------------------------- D. admin
  perform pg_temp.su();
  if v_admin is not null then
    update public.profiles set role = 'admin' where id = v_admin;
    insert into public.owner_applications (user_id, mess_name, phone_number, upi_id)
      values (v_admin, 'Audit mess', '1234567890', 'audit@upi');
    select id into v_app from public.owner_applications where user_id = v_stu_a limit 1;
    if v_ev_a is not null and v_ev_a2 is not null then
      insert into public.disputes (ledger_event_id, raised_by, reason) values (v_ev_a, v_stu_a, 'audit dispute for student') returning id into v_d1;
      insert into public.disputes (ledger_event_id, raised_by, reason) values (v_ev_a2, v_stu_a, 'audit dispute for owner') returning id into v_d2;
    end if;
    perform pg_temp.act(v_admin);
    perform pg_temp.chk('admin reads owner applications', pg_temp.probe('select 1 from public.owner_applications'), 'ROWS>0');
    perform pg_temp.chk('admin lists pending applications', pg_temp.probe('select * from public.admin_list_pending_owner_applications()'), 'ROWS>0');
    perform pg_temp.chk('admin lists open disputes', pg_temp.probe('select * from public.admin_list_open_disputes()'), 'OK');
    perform pg_temp.chk('admin has no blanket subscription access', pg_temp.probe('select 1 from public.subscriptions'), 'rows=0');
    perform pg_temp.chk('admin has no blanket ledger access', pg_temp.probe('select 1 from public.meal_ledger_events'), 'rows=0');
    perform pg_temp.chk('admin has no blanket profile access', pg_temp.probe(format('select 1 from public.profiles where id <> %L', v_admin)), 'rows=0');
    perform pg_temp.chk('admin cannot edit roles directly', pg_temp.dml(format('update public.profiles set role = ''admin'' where id = %L', v_stu_a)), 'ERR42501');
    perform pg_temp.chk('admin cannot write ledger directly', pg_temp.dml('delete from public.meal_ledger_events'), 'ERR42501');
    if v_d1 is not null then
      perform pg_temp.chk('admin sees open disputes', pg_temp.probe('select * from public.admin_list_open_disputes()'), 'ROWS>0');
      perform pg_temp.chk('admin resolves dispute for student', pg_temp.probe(format('select public.admin_resolve_dispute_for_student(%L)', v_d1)), 'rows=1');
      perform pg_temp.chk('admin resolves dispute for owner', pg_temp.probe(format('select public.admin_resolve_dispute_for_owner(%L)', v_d2)), 'rows=1');
      perform pg_temp.chk('a resolved dispute cannot be resolved again', pg_temp.probe(format('select public.admin_resolve_dispute_for_student(%L)', v_d1)), 'ANYERR');
      perform pg_temp.su();
      perform pg_temp.chk('resolutions appended ledger events (history untouched)', pg_temp.probe(format('select 1 from public.meal_ledger_events where dispute_id in (%L, %L)', v_d1, v_d2)), 'rows=2');
      perform pg_temp.chk('disputes recorded resolver and time', pg_temp.probe(format('select 1 from public.disputes where id in (%L, %L) and status = ''RESOLVED'' and resolved_by = %L and resolved_at is not null', v_d1, v_d2, v_admin)), 'rows=2');
      perform pg_temp.act(v_admin);
    end if;
    perform pg_temp.chk('admin approves owner application', pg_temp.probe(format('select public.admin_approve_owner_application(%L, %L)', v_stu_a, v_app)), 'rows=1');
    perform pg_temp.su();
    perform pg_temp.chk('approval promoted applicant and created a pending mess', pg_temp.probe(format('select 1 from public.profiles p join public.messes m on m.owner_id = p.id where p.id = %L and p.role = ''mess_owner'' and m.status = ''pending''', v_stu_a)), 'ROWS>0');
    perform pg_temp.su();
  else
    perform set_config('audit.report', coalesce(current_setting('audit.report', true), '') || E'NOTE admin section skipped: no student without subscriptions to promote temporarily\n', true);
  end if;

  -- ------------------------------- F. instant owner onboarding, auto-approval, trust
  perform pg_temp.su();
  for v_i in 1..16 loop
    v_users := v_users || gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
      values (v_users[v_i], '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
              'audit8b-' || v_i || '-' || v_users[v_i] || '@example.invalid', '{}'::jsonb, now(), now());
  end loop;
  perform pg_temp.chk('new signups are students', pg_temp.probe(format('select 1 from public.profiles where id = any(%L::uuid[]) and role = ''student''', v_users)), 'rows=16');

  perform pg_temp.anon();
  perform pg_temp.chk('anon cannot use save_push_subscription', pg_temp.probe($q$select public.save_push_subscription('https://push.example.invalid/a', 'p256dh-anon-key-material', 'auth-anon-key', null)$q$), 'ERR42501');
  perform pg_temp.chk('anon cannot become owner', pg_temp.probe($q$select public.become_mess_owner('Audit new mess', '9876543210', 'audit@upi')$q$), 'ERR42501');
  perform pg_temp.chk('anon cannot read listing gaps', pg_temp.probe(format('select public.get_mess_listing_gaps(%L)', v_mess_a)), 'ERR42501');

  perform pg_temp.act(v_own_a);
  perform pg_temp.chk('existing owner cannot become owner again', pg_temp.probe($q$select public.become_mess_owner('Audit new mess', '9876543210', 'audit@upi')$q$), 'ANYERR');

  perform pg_temp.act(v_users[2]);
  perform pg_temp.chk('become owner rejects a bad phone', pg_temp.val($q$public.become_mess_owner('Audit new mess', 'call me', 'audit@upi')$q$), 'ERR 22023');
  perform pg_temp.chk('become owner rejects a bad UPI id', pg_temp.val($q$public.become_mess_owner('Audit new mess', '9876543210', 'not a upi')$q$), 'ERR 22023');
  perform pg_temp.chk('become owner rejects a one-letter name', pg_temp.val($q$public.become_mess_owner('A', '9876543210', 'audit@upi')$q$), 'ERR 22023');
  perform pg_temp.su();
  perform pg_temp.chk('rejected attempts changed nothing', pg_temp.probe(format('select 1 from public.profiles where id = %L and role = ''student''', v_users[2])), 'rows=1');

  perform pg_temp.act(v_users[1]);
  perform pg_temp.chk('student becomes owner instantly', pg_temp.probe($q$select public.become_mess_owner('Audit new mess', '9876543210', 'audit@upi')$q$), 'rows=1');
  perform pg_temp.chk('role changes at most once (second call rejected)', pg_temp.probe($q$select public.become_mess_owner('Audit new mess', '9876543210', 'audit@upi')$q$), 'ANYERR');
  perform pg_temp.su();
  select m.id into v_nm from public.messes m where m.owner_id = v_users[1];
  perform pg_temp.chk('owner role granted by the function only', pg_temp.probe(format('select 1 from public.profiles where id = %L and role = ''mess_owner''', v_users[1])), 'rows=1');
  perform pg_temp.chk('new mess starts pending', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''pending''', v_nm)), 'rows=1');
  perform pg_temp.chk('audit trail application recorded as approved', pg_temp.probe(format('select 1 from public.owner_applications where user_id = %L and status = ''approved''', v_users[1])), 'rows=1');

  perform pg_temp.anon();
  perform pg_temp.chk('anon cannot see a pending mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=0');
  perform pg_temp.act(v_stu_a);
  perform pg_temp.chk('student cannot see a pending mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=0');
  perform pg_temp.chk('student cannot read listing gaps of a mess', pg_temp.val(format('public.get_mess_listing_gaps(%L)', v_nm)), 'null');
  perform pg_temp.act(v_own_a);
  perform pg_temp.chk('other owner cannot read listing gaps', pg_temp.val(format('public.get_mess_listing_gaps(%L)', v_nm)), 'null');

  perform pg_temp.act(v_users[1]);
  perform pg_temp.chk('owner sees what is still missing', pg_temp.val(format('public.get_mess_listing_gaps(%L)', v_nm)), '{address,location,qr_code,plan,meal_settings}');
  perform pg_temp.chk('owner fills the address', pg_temp.dml(format('update public.messes set address_line = ''1 Test Road'', city = ''Testville'', state = ''Karnataka'' where id = %L', v_nm)), 'rows=1');
  perform pg_temp.chk('owner adds a plan', pg_temp.dml(format('insert into public.mess_plans (mess_id, name, billing_mode, entitled_meals, price_minor, meal_types) values (%L, ''Audit plan'', ''MEAL_COUNTER'', 30, 300000, array[''lunch''])', v_nm)), 'rows=1');
  perform pg_temp.chk('owner adds meal settings', pg_temp.dml(format('insert into public.mess_meal_settings (mess_id, meal_type, cutoff_time, service_start_time, service_end_time, available_days, is_available) values (%L, ''lunch'', ''10:00'', ''12:00'', ''14:00'', array[1,2,3,4,5,6,7]::smallint[], true)', v_nm)), 'rows=1');
  perform pg_temp.chk('owner saves the pin', pg_temp.val(format('public.save_mess_coordinates(%L, 12.97, 77.59)', v_nm)), 'true');
  perform pg_temp.chk('gaps shrink as items are added', pg_temp.val(format('public.get_mess_listing_gaps(%L)', v_nm)), '{qr_code}');
  perform pg_temp.su();
  perform pg_temp.chk('still pending while a requirement is missing', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''pending''', v_nm)), 'rows=1');
  perform pg_temp.act(v_users[1]);
  perform pg_temp.chk('owner saves QR (last requirement)', pg_temp.val(format('public.save_mess_payment_details(%L, ''audit@upi'', ''9876543210'', ''https://example.com/audit-qr.png'')', v_nm)), 'true');
  perform pg_temp.chk('no gaps left', pg_temp.val(format('public.get_mess_listing_gaps(%L)', v_nm)), '{}');
  perform pg_temp.su();
  perform pg_temp.chk('mess approved automatically once complete', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''approved''', v_nm)), 'rows=1');
  perform pg_temp.anon();
  perform pg_temp.chk('anon now sees the approved mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=1');
  perform pg_temp.act(v_users[1]);
  perform pg_temp.chk('owner still cannot set status', pg_temp.dml(format('update public.messes set status = ''suspended'' where id = %L', v_nm)), 'ERR42501');

  -- new-mess subscriber cap (5 live subscriptions until 3 reviews)
  perform pg_temp.su();
  select p.id into v_nm_plan from public.mess_plans p where p.mess_id = v_nm limit 1;
  for v_i in 3..7 loop
    insert into public.subscriptions (student_id, mess_id, plan_id, plan_name, start_date, status, billing_mode, entitled_meals, price_minor, currency_code, meal_types)
      select v_users[v_i], v_nm, p.id, p.name, current_date, 'pending', p.billing_mode, p.entitled_meals, p.price_minor, p.currency_code, p.meal_types
      from public.mess_plans p where p.id = v_nm_plan;
  end loop;
  perform pg_temp.act(v_users[3]);
  perform pg_temp.chk('existing subscriber is not blocked by the cap (idempotent)', pg_temp.probe(format('select public.create_pending_subscription(%L)', v_nm_plan)), 'rows=1');
  perform pg_temp.act(v_users[8]);
  perform pg_temp.chk('sixth subscriber blocked on a new mess', pg_temp.val(format('public.create_pending_subscription(%L)', v_nm_plan)), 'ERR P0001');
  -- a cancelled request frees its seat under the cap and cannot dodge the cap later
  perform pg_temp.su();
  update public.subscriptions set status = 'cancelled' where student_id = v_users[4] and mess_id = v_nm;
  perform pg_temp.act(v_users[8]);
  perform pg_temp.chk('a cancelled request frees a seat under the cap', pg_temp.probe(format('select public.create_pending_subscription(%L)', v_nm_plan)), 'rows=1');
  perform pg_temp.act(v_users[4]);
  perform pg_temp.chk('the cancelled student is blocked again when the mess is full', pg_temp.val(format('public.create_pending_subscription(%L)', v_nm_plan)), 'ERR P0001');
  perform pg_temp.su();
  for v_i in 3..5 loop
    insert into public.reviews (student_id, mess_id, rating) values (v_users[v_i], v_nm, 5);
  end loop;
  perform pg_temp.act(v_users[8]);
  perform pg_temp.chk('cap lifts after three reviews', pg_temp.probe(format('select public.create_pending_subscription(%L)', v_nm_plan)), 'rows=1');
  perform pg_temp.act(v_users[4]);
  perform pg_temp.chk('cap lifts after three reviews (also for a cancelled student)', pg_temp.probe(format('select public.create_pending_subscription(%L)', v_nm_plan)), 'rows=1');

  -- rating-based suspension and reinstatement (needs 10+ reviews)
  perform pg_temp.su();
  for v_i in 6..11 loop
    insert into public.reviews (student_id, mess_id, rating) values (v_users[v_i], v_nm, 1);
  end loop;
  perform pg_temp.chk('nine reviews never suspend', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''approved''', v_nm)), 'rows=1');
  insert into public.reviews (student_id, mess_id, rating) values (v_users[12], v_nm, 1);
  perform pg_temp.chk('ten reviews averaging under 2.5 suspend the mess', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''suspended''', v_nm)), 'rows=1');
  perform pg_temp.anon();
  perform pg_temp.chk('anon cannot see a suspended mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=0');
  perform pg_temp.act(v_stu_b);
  perform pg_temp.chk('non-subscriber cannot see a suspended mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=0');
  perform pg_temp.chk('non-subscriber cannot see suspended meal settings', pg_temp.probe(format('select 1 from public.mess_meal_settings where mess_id = %L', v_nm)), 'rows=0');
  perform pg_temp.chk('suspended mess leaves discovery', pg_temp.probe(format('select 1 from public.get_top_rated_approved_messes(0, 50) where id = %L', v_nm)), 'rows=0');
  perform pg_temp.chk('nobody can subscribe to a suspended mess', pg_temp.val(format('public.create_pending_subscription(%L)', v_nm_plan)), 'ERR P0001');
  perform pg_temp.act(v_users[3]);
  perform pg_temp.chk('existing subscriber still sees the suspended mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=1');
  perform pg_temp.chk('existing subscriber still sees its meal settings', pg_temp.probe(format('select 1 from public.mess_meal_settings where mess_id = %L', v_nm)), 'ROWS>0');
  perform pg_temp.act(v_users[1]);
  perform pg_temp.chk('owner still sees own suspended mess', pg_temp.probe(format('select 1 from public.messes where id = %L', v_nm)), 'rows=1');
  perform pg_temp.chk('suspended mess cannot self-approve', pg_temp.dml(format('update public.messes set status = ''approved'' where id = %L', v_nm)), 'ERR42501');
  perform pg_temp.su();
  for v_i in 13..15 loop
    insert into public.reviews (student_id, mess_id, rating) values (v_users[v_i], v_nm, 5);
  end loop;
  perform pg_temp.chk('average still under 3.0 keeps the mess suspended', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''suspended''', v_nm)), 'rows=1');
  insert into public.reviews (student_id, mess_id, rating) values (v_users[16], v_nm, 5);
  perform pg_temp.chk('recovery to 3.0 or better reinstates the mess', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''approved''', v_nm)), 'rows=1');
  update public.messes set status = 'banned' where id = v_nm;
  insert into public.reviews (student_id, mess_id, rating) values (v_stu_a, v_nm, 5);
  perform pg_temp.chk('a banned mess is never reinstated automatically', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''banned''', v_nm)), 'rows=1');
  update public.messes set status = 'pending' where id = v_nm;
  update public.messes set name = name where id = v_nm;
  perform pg_temp.chk('a pending mess with no gaps is approved by the next change', pg_temp.probe(format('select 1 from public.messes where id = %L and status = ''approved''', v_nm)), 'rows=1');


  -- ------------------------------------------------ mess pictures: bucket, gallery, dish library, pricing note
  perform pg_temp.su();
  perform pg_temp.chk('mess-photos bucket is public, 3 MB, jpeg/png/webp only',
    pg_temp.val($q$(select public and file_size_limit = 3145728 and cardinality(allowed_mime_types) = 3
      and allowed_mime_types @> array['image/jpeg','image/png','image/webp'] from storage.buckets where id = 'mess-photos')$q$), 'true');
  perform pg_temp.chk('picture limit trigger function is not callable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='private' and p.proname='enforce_mess_picture_limit'
        and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('picture tables: visitors have no write privileges',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name in ('mess_photos','mess_dish_photos') and grantee='anon'
        and privilege_type in ('INSERT','UPDATE')$q$), 'rows=0');
  perform pg_temp.chk('picture tables: owners cannot change id, mess_id or created_at after insert',
    pg_temp.probe($q$select 1 from information_schema.column_privileges
      where table_schema='public' and table_name in ('mess_photos','mess_dish_photos') and grantee='authenticated'
        and privilege_type='UPDATE' and column_name in ('id','mess_id','created_at')$q$), 'rows=0');
  perform pg_temp.chk('owner storage policies exist for insert, select and delete',
    pg_temp.val($q$(select count(*) from pg_policies where schemaname='storage' and tablename='objects'
      and policyname in ('mess_photos_owner_insert','mess_photos_owner_select','mess_photos_owner_delete'))$q$), '3');

  insert into public.mess_photos (mess_id, kind, storage_path)
    values (v_mess_a, 'kitchen', v_mess_a::text || '/gallery/audit-a.webp'),
           (v_mess_b, 'kitchen', v_mess_b::text || '/gallery/audit-b.webp');
  insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path)
    values (v_mess_a, 'Chole Bhature', 'chole bhature', v_mess_a::text || '/dishes/audit-a.webp'),
           (v_mess_b, 'Chole Bhature', 'chole bhature', v_mess_b::text || '/dishes/audit-b.webp');
  insert into storage.objects (bucket_id, name) values ('mess-photos', v_mess_b::text || '/gallery/audit-b.webp');

  -- visitors
  perform pg_temp.anon();
  perform pg_temp.chk('anon reads gallery of approved messes', pg_temp.probe(format('select 1 from public.mess_photos where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('anon reads dish library of approved messes', pg_temp.probe(format('select 1 from public.mess_dish_photos where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('anon reads pricing_note', pg_temp.probe('select pricing_note from public.messes'), 'OK');
  perform pg_temp.chk('anon cannot insert gallery photo', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_a, v_mess_a::text || '/gallery/anon.webp')), 'ERR42501');
  perform pg_temp.chk('anon cannot insert dish photo', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''x'', ''x'', %L)', v_mess_a, v_mess_a::text || '/dishes/anon.webp')), 'ERR42501');
  perform pg_temp.chk('anon cannot delete gallery photos', pg_temp.dml('delete from public.mess_photos'), 'DENY');
  perform pg_temp.chk('anon cannot delete dish photos', pg_temp.dml('delete from public.mess_dish_photos'), 'DENY');
  perform pg_temp.chk('anon cannot update pricing_note', pg_temp.dml('update public.messes set pricing_note = ''x'''), 'ERR42501');
  perform pg_temp.chk('anon cannot upload to mess-photos', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-photos'', %L)', v_mess_a::text || '/gallery/anon.webp')), 'ERR42501');

  -- a student
  perform pg_temp.act(v_stu_a);
  perform pg_temp.chk('student reads gallery', pg_temp.probe(format('select 1 from public.mess_photos where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('student reads dish library', pg_temp.probe(format('select 1 from public.mess_dish_photos where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('student cannot insert gallery photo', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_a, v_mess_a::text || '/gallery/student.webp')), 'ERR42501');
  perform pg_temp.chk('student cannot insert dish photo', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''x'', ''x'', %L)', v_mess_a, v_mess_a::text || '/dishes/student.webp')), 'ERR42501');
  perform pg_temp.chk('student cannot edit gallery caption', pg_temp.dml(format('update public.mess_photos set caption = ''x'' where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot edit dish name', pg_temp.dml(format('update public.mess_dish_photos set dish_name = ''x'' where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot delete gallery photos', pg_temp.dml(format('delete from public.mess_photos where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot delete dish photos', pg_temp.dml(format('delete from public.mess_dish_photos where mess_id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot edit pricing_note', pg_temp.dml(format('update public.messes set pricing_note = ''x'' where id = %L', v_mess_a)), 'DENY');
  perform pg_temp.chk('student cannot upload to mess-photos', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-photos'', %L)', v_mess_a::text || '/gallery/student.webp')), 'ERR42501');
  perform pg_temp.chk('student cannot list mess-photos files', pg_temp.probe(format('select 1 from storage.objects where bucket_id = ''mess-photos'' and name like %L', v_mess_b::text || '/%')), 'rows=0');

  -- owner A
  perform pg_temp.act(v_own_a);
  perform pg_temp.chk('owner adds a gallery photo to own mess', pg_temp.dml(format('insert into public.mess_photos (mess_id, kind, storage_path, caption) values (%L, ''dining'', %L, ''Dining hall'')', v_mess_a, v_mess_a::text || '/gallery/owner.webp')), 'rows=1');
  perform pg_temp.chk('owner cannot add gallery photo to other mess', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_b, v_mess_b::text || '/gallery/owner.webp')), 'ERR42501');
  perform pg_temp.chk('gallery path must sit in the mess own folder', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_a, v_mess_b::text || '/gallery/steal.webp')), 'ERR 23514');
  perform pg_temp.chk('gallery path cannot climb folders', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_a, v_mess_a::text || '/gallery/..')), 'ERR 23514');
  perform pg_temp.chk('gallery path must be inside gallery folder', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) values (%L, %L)', v_mess_a, v_mess_a::text || '/dishes/wrong.webp')), 'ERR 23514');
  perform pg_temp.chk('gallery kind is restricted', pg_temp.dml(format('insert into public.mess_photos (mess_id, kind, storage_path) values (%L, ''bad'', %L)', v_mess_a, v_mess_a::text || '/gallery/kind.webp')), 'ERR 23514');
  perform pg_temp.chk('gallery caption length is capped', pg_temp.dml(format('update public.mess_photos set caption = repeat(''x'', 121) where mess_id = %L', v_mess_a)), 'ERR 23514');
  perform pg_temp.chk('owner edits own gallery caption', pg_temp.dml(format('update public.mess_photos set caption = ''Kitchen'' where mess_id = %L', v_mess_a)), 'ROWS>0');
  perform pg_temp.chk('owner cannot repoint a gallery photo', pg_temp.dml(format('update public.mess_photos set storage_path = %L where mess_id = %L', v_mess_a::text || '/gallery/other.webp', v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot move a gallery photo to another mess', pg_temp.dml(format('update public.mess_photos set mess_id = %L where mess_id = %L', v_mess_b, v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot edit other gallery', pg_temp.dml(format('update public.mess_photos set caption = ''x'' where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot delete other gallery', pg_temp.dml(format('delete from public.mess_photos where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner deletes own gallery photo', pg_temp.dml(format('delete from public.mess_photos where storage_path = %L', v_mess_a::text || '/gallery/owner.webp')), 'rows=1');

  perform pg_temp.chk('owner adds a dish picture to own mess', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''Paneer Tikka'', ''paneer tikka'', %L)', v_mess_a, v_mess_a::text || '/dishes/paneer.webp')), 'rows=1');
  perform pg_temp.chk('one picture per dish name', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''Paneer  Tikka!'', ''paneer tikka'', %L)', v_mess_a, v_mess_a::text || '/dishes/paneer2.webp')), 'ERR 23505');
  perform pg_temp.chk('owner cannot add dish picture to other mess', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''Dal'', ''dal'', %L)', v_mess_b, v_mess_b::text || '/dishes/dal.webp')), 'ERR42501');
  perform pg_temp.chk('dish path must sit in the mess own folder', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''Dal'', ''dal'', %L)', v_mess_a, v_mess_b::text || '/dishes/steal.webp')), 'ERR 23514');
  perform pg_temp.chk('dish key cannot be empty', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''Dal'', '''', %L)', v_mess_a, v_mess_a::text || '/dishes/empty.webp')), 'ERR 23514');
  perform pg_temp.chk('dish name cannot be blank', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) values (%L, ''   '', ''x'', %L)', v_mess_a, v_mess_a::text || '/dishes/blank.webp')), 'ERR 23514');
  perform pg_temp.chk('owner renames own dish picture', pg_temp.dml(format('update public.mess_dish_photos set dish_name = ''Paneer Tikka Masala'', dish_key = ''paneer tikka masala'' where image_path = %L', v_mess_a::text || '/dishes/paneer.webp')), 'rows=1');
  perform pg_temp.chk('owner cannot move a dish picture to another mess', pg_temp.dml(format('update public.mess_dish_photos set mess_id = %L where mess_id = %L', v_mess_b, v_mess_a)), 'ERR42501');
  perform pg_temp.chk('owner cannot edit other dish library', pg_temp.dml(format('update public.mess_dish_photos set dish_name = ''x'' where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner cannot delete other dish library', pg_temp.dml(format('delete from public.mess_dish_photos where mess_id = %L', v_mess_b)), 'DENY');
  perform pg_temp.chk('owner deletes own dish picture', pg_temp.dml(format('delete from public.mess_dish_photos where image_path = %L', v_mess_a::text || '/dishes/paneer.webp')), 'rows=1');

  perform pg_temp.chk('owner sets own pricing note', pg_temp.dml(format('update public.messes set pricing_note = ''Price divided by meals in the plan'' where id = %L', v_mess_a)), 'rows=1');
  perform pg_temp.chk('pricing note length is capped', pg_temp.dml(format('update public.messes set pricing_note = repeat(''x'', 501) where id = %L', v_mess_a)), 'ERR 23514');
  perform pg_temp.chk('owner cannot set other mess pricing note', pg_temp.dml(format('update public.messes set pricing_note = ''x'' where id = %L', v_mess_b)), 'DENY');

  perform pg_temp.chk('owner uploads into own mess folder', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-photos'', %L)', v_mess_a::text || '/gallery/audit-file.webp')), 'rows=1');
  perform pg_temp.chk('owner cannot upload into other mess folder', pg_temp.dml(format('insert into storage.objects (bucket_id, name) values (''mess-photos'', %L)', v_mess_b::text || '/gallery/evil.webp')), 'ERR42501');
  perform pg_temp.chk('owner cannot upload outside a mess folder', pg_temp.dml('insert into storage.objects (bucket_id, name) values (''mess-photos'', ''loose.webp'')'), 'ERR42501');
  perform pg_temp.chk('owner lists own mess files', pg_temp.probe(format('select 1 from storage.objects where bucket_id = ''mess-photos'' and name like %L', v_mess_a::text || '/%')), 'ROWS>0');
  perform pg_temp.chk('owner cannot list other mess files', pg_temp.probe(format('select 1 from storage.objects where bucket_id = ''mess-photos'' and name like %L', v_mess_b::text || '/%')), 'rows=0');

  -- per-mess limits (superuser still fires the trigger)
  perform pg_temp.su();
  perform pg_temp.chk('gallery is limited to 10 photos per mess', pg_temp.dml(format('insert into public.mess_photos (mess_id, storage_path) select %L, %L || ''/gallery/limit-'' || g || ''.webp'' from generate_series(1, 20) g', v_mess_a, v_mess_a::text)), 'ERR P0001');
  perform pg_temp.chk('dish library is limited to 200 pictures per mess', pg_temp.dml(format('insert into public.mess_dish_photos (mess_id, dish_name, dish_key, image_path) select %L, ''d'' || g, ''d'' || g, %L || ''/dishes/limit-'' || g || ''.webp'' from generate_series(1, 250) g', v_mess_a, v_mess_a::text)), 'ERR P0001');

  -- ------------------------------------------------ step 7: reject and cancel pending payments
  perform pg_temp.su();
  declare
    v_r1 uuid := gen_random_uuid();
    v_r2 uuid := gen_random_uuid();
    v_s1 uuid; v_s2 uuid;
    v_plan7 uuid;
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
      values (v_r1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'audit7-1-' || v_r1 || '@example.invalid', '{}'::jsonb, now(), now()),
             (v_r2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'audit7-2-' || v_r2 || '@example.invalid', '{}'::jsonb, now(), now());
    select mp.id into v_plan7 from public.mess_plans mp join public.messes m on m.id = mp.mess_id
      where mp.mess_id = v_mess_a and mp.is_active and m.status = 'approved' limit 1;
    if v_plan7 is null then
      perform pg_temp.chk('step 7 fixture: approved mess with an active plan', 'missing', 'present');
    else
      insert into public.subscriptions (student_id, mess_id, plan_id, plan_name, start_date, status, billing_mode, entitled_meals, price_minor, currency_code, meal_types)
        select v_r1, mp.mess_id, mp.id, mp.name, current_date, 'pending', mp.billing_mode, mp.entitled_meals, mp.price_minor, mp.currency_code, mp.meal_types from public.mess_plans mp where mp.id = v_plan7
        returning id into v_s1;
      insert into public.subscriptions (student_id, mess_id, plan_id, plan_name, start_date, status, billing_mode, entitled_meals, price_minor, currency_code, meal_types)
        select v_r2, mp.mess_id, mp.id, mp.name, current_date, 'pending', mp.billing_mode, mp.entitled_meals, mp.price_minor, mp.currency_code, mp.meal_types from public.mess_plans mp where mp.id = v_plan7
        returning id into v_s2;

      perform pg_temp.chk('step 7 wrappers are SECURITY INVOKER',
        pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname in ('reject_pending_subscription','cancel_pending_subscription') and p.prosecdef$q$), 'rows=0');
      perform pg_temp.chk('step 7 private functions pin search_path and are not anon-executable',
        pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname in ('public','private') and p.proname in ('reject_pending_subscription','cancel_pending_subscription')
            and (has_function_privilege('anon', p.oid, 'execute')
                 or (p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')))$q$), 'rows=0');
      perform pg_temp.chk('rejected without a reason is refused by the table',
        pg_temp.dml(format('update public.subscriptions set status = ''rejected'' where id = %L', v_s1)), 'ERR 23514');
      perform pg_temp.chk('unknown status is refused by the table',
        pg_temp.dml(format('update public.subscriptions set status = ''bogus'' where id = %L', v_s1)), 'ERR 23514');
      perform pg_temp.chk('reason longer than 200 characters is refused by the table',
        pg_temp.dml(format('update public.subscriptions set status = ''rejected'', rejection_reason = repeat(''x'', 201) where id = %L', v_s1)), 'ERR 23514');

      perform pg_temp.anon();
      perform pg_temp.chk('anon cannot reject', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''No payment seen'')', v_s1)), 'ERR42501');
      perform pg_temp.chk('anon cannot cancel', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_s1)), 'ERR42501');

      perform pg_temp.act(v_r2);
      perform pg_temp.chk('other student cannot cancel', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_s1)), 'ANYERR');
      perform pg_temp.chk('student cannot reject', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''No payment seen'')', v_s2)), 'ANYERR');
      perform pg_temp.chk('student cannot change a subscription directly', pg_temp.dml(format('update public.subscriptions set status = ''cancelled'' where id = %L', v_s2)), 'DENY');
      perform pg_temp.chk('student cannot cancel an active subscription', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_sub_a)), 'ANYERR');

      perform pg_temp.act(v_own_b);
      perform pg_temp.chk('other owner cannot reject', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''No payment seen'')', v_s1)), 'ANYERR');

      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot cancel on a student behalf', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_s1)), 'ANYERR');
      perform pg_temp.chk('owner cannot reject an active subscription', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''No payment seen'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('reject needs a reason', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''   '')', v_s1)), 'ANYERR');
      perform pg_temp.chk('reject reason must be at least 3 characters', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''ab'')', v_s1)), 'ANYERR');
      perform pg_temp.chk('reject reason is capped at 200 characters', pg_temp.probe(format('select public.reject_pending_subscription(%L, repeat(''x'', 201))', v_s1)), 'ANYERR');
      perform pg_temp.chk('failed rejects left the request pending', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''pending''', v_s1)), 'rows=1');
      perform pg_temp.chk('owner rejects own pending request', pg_temp.val(format('public.reject_pending_subscription(%L, ''  Payment not received  '')', v_s1)), v_s1::text);
      perform pg_temp.chk('rejecting twice is harmless', pg_temp.val(format('public.reject_pending_subscription(%L, ''Payment not received'')', v_s1)), v_s1::text);
      perform pg_temp.chk('rejected request keeps the trimmed reason', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''rejected'' and rejection_reason = ''Payment not received''', v_s1)), 'rows=1');
      perform pg_temp.chk('owner cannot activate a rejected request', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_s1)), 'DENY');
      perform pg_temp.chk('owner cannot cancel it either', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_s1)), 'ANYERR');

      perform pg_temp.act(v_r1);
      perform pg_temp.chk('student reads the rejection reason', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''rejected'' and rejection_reason = ''Payment not received''', v_s1)), 'rows=1');
      perform pg_temp.chk('student cannot cancel a rejected request', pg_temp.probe(format('select public.cancel_pending_subscription(%L)', v_s1)), 'ANYERR');
      perform pg_temp.chk('student can subscribe again after a rejection (row is reused)', pg_temp.val(format('public.create_pending_subscription(%L)', v_plan7)), v_s1::text);
      perform pg_temp.chk('reused request is pending with no old reason', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''pending'' and rejection_reason is null', v_s1)), 'rows=1');
      perform pg_temp.chk('subscribing again while pending returns the same request', pg_temp.val(format('public.create_pending_subscription(%L)', v_plan7)), v_s1::text);
      perform pg_temp.chk('student cancels own pending request', pg_temp.val(format('public.cancel_pending_subscription(%L)', v_s1)), v_s1::text);
      perform pg_temp.chk('cancelling twice is harmless', pg_temp.val(format('public.cancel_pending_subscription(%L)', v_s1)), v_s1::text);
      perform pg_temp.chk('cancelled request is visible as cancelled', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''cancelled''', v_s1)), 'rows=1');

      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot reject a cancelled request', pg_temp.probe(format('select public.reject_pending_subscription(%L, ''No payment seen'')', v_s1)), 'ANYERR');
      perform pg_temp.chk('owner cannot activate a cancelled request', pg_temp.dml(format('update public.subscriptions set status = ''active'' where id = %L', v_s1)), 'DENY');

      perform pg_temp.act(v_r1);
      perform pg_temp.chk('student can subscribe again after cancelling', pg_temp.val(format('public.create_pending_subscription(%L)', v_plan7)), v_s1::text);
      perform pg_temp.chk('student cannot see another student request', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''pending''', v_s2)), 'rows=0');

      perform pg_temp.act(v_r2);
      perform pg_temp.chk('other student own request is still pending', pg_temp.probe(format('select 1 from public.subscriptions where id = %L and status = ''pending''', v_s2)), 'rows=1');
      perform pg_temp.chk('rejection reason is private to the two sides', pg_temp.probe(format('select 1 from public.subscriptions where id = %L', v_s1)), 'rows=0');

      perform pg_temp.su();
      perform pg_temp.chk('no ledger events were created by reject or cancel', pg_temp.probe(format('select 1 from public.meal_ledger_events where subscription_id in (%L, %L)', v_s1, v_s2)), 'rows=0');
    end if;
  end;


  -- ------------------------------------------------ step 8: owner payment alerts (push)
  perform pg_temp.su();
  declare
    v_u8 uuid := gen_random_uuid();
    v_plan8 uuid;
    v_s8 uuid;
    v_n bigint;
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
      values (v_u8, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'audit8-' || v_u8 || '@example.invalid', '{}'::jsonb, now(), now());
    select mp.id into v_plan8 from public.mess_plans mp where mp.mess_id = v_mess_a and mp.is_active limit 1;
    if v_plan8 is null then
      perform pg_temp.chk('step 8 fixture: active plan on mess A', 'missing', 'present');
    else
      delete from public.push_subscriptions where student_id in (v_own_a, v_own_b);
      insert into public.push_subscriptions (student_id, endpoint, p256dh, auth) values
        (v_own_a, 'https://push.example.invalid/owner-a-alerts', 'p256dh-owner-a-key-material', 'auth-owner-a-key'),
        (v_own_b, 'https://push.example.invalid/owner-b-alerts', 'p256dh-owner-b-key-material', 'auth-owner-b-key');

      insert into public.subscriptions (student_id, mess_id, plan_id, plan_name, start_date, status, billing_mode, entitled_meals, price_minor, currency_code, meal_types)
        select v_u8, mp.mess_id, mp.id, mp.name, current_date, 'pending', mp.billing_mode, mp.entitled_meals, mp.price_minor, mp.currency_code, mp.meal_types from public.mess_plans mp where mp.id = v_plan8
        returning id into v_s8;

      perform pg_temp.chk('a new pending request queues exactly one owner alert',
        pg_temp.val(format($q$(select count(*) from net.http_request_queue where convert_from(body, 'utf8')::jsonb ->> 'subscription_id' = %L)$q$, v_s8::text)), '1');
      update public.subscriptions set plan_name = plan_name where id = v_s8;
      perform pg_temp.chk('editing a pending request without changing status queues no extra alert',
        pg_temp.val(format($q$(select count(*) from net.http_request_queue where convert_from(body, 'utf8')::jsonb ->> 'subscription_id' = %L)$q$, v_s8::text)), '1');

      -- recipients: service role only, owner of that mess only
      set local role service_role;
      perform pg_temp.chk('recipients include the owner of the requested mess',
        pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L) where endpoint = ''https://push.example.invalid/owner-a-alerts'')', v_s8)), '1');
      perform pg_temp.chk('recipients never include another owner',
        pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L) where endpoint <> ''https://push.example.invalid/owner-a-alerts'')', v_s8)), '0');
      perform pg_temp.su();

      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot call the recipients function', pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L))', v_s8)), 'ERR42501');
      perform pg_temp.act(v_u8);
      perform pg_temp.chk('student cannot call the recipients function', pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L))', v_s8)), 'ERR42501');
      perform pg_temp.anon();
      perform pg_temp.chk('anon cannot call the recipients function', pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L))', v_s8)), 'ERR42501');
      perform pg_temp.chk('anon cannot run the alert trigger function', pg_temp.val('(select count(*) from private.notify_owner_of_payment_request())'), 'ERR42501');
      perform pg_temp.su();

      -- cancel, then subscribe again: the revival is a new request and alerts again
      update public.subscriptions set status = 'cancelled' where id = v_s8;
      perform pg_temp.chk('cancelling does not queue an alert',
        pg_temp.val(format($q$(select count(*) from net.http_request_queue where convert_from(body, 'utf8')::jsonb ->> 'subscription_id' = %L)$q$, v_s8::text)), '1');
      set local role service_role;
      perform pg_temp.chk('no recipients once the request is no longer pending',
        pg_temp.val(format('(select count(*) from public.get_owner_payment_alert_recipients(%L))', v_s8)), '0');
      perform pg_temp.su();
      update public.subscriptions set status = 'pending' where id = v_s8;
      perform pg_temp.chk('a revived request queues a second alert',
        pg_temp.val(format($q$(select count(*) from net.http_request_queue where convert_from(body, 'utf8')::jsonb ->> 'subscription_id' = %L)$q$, v_s8::text)), '2');

      -- owner push endpoint handling
      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner reads own alert endpoint', pg_temp.probe(format('select 1 from public.push_subscriptions where student_id = %L', v_own_a)), 'ROWS>0');
      perform pg_temp.chk('owner cannot read another owner alert endpoint', pg_temp.probe(format('select 1 from public.push_subscriptions where student_id = %L', v_own_b)), 'rows=0');
      perform pg_temp.chk('owner cannot delete another owner alert endpoint', pg_temp.dml(format('delete from public.push_subscriptions where student_id = %L', v_own_b)), 'DENY');
      perform pg_temp.chk('owner can save an endpoint through the function', pg_temp.val('public.save_push_subscription(''https://push.example.invalid/owner-a-alerts'', ''p256dh-owner-a-key-material'', ''auth-owner-a-key'', null)'), 'true');
      perform pg_temp.chk('owner cannot save push rows directly', pg_temp.dml(format('insert into public.push_subscriptions (student_id, endpoint, p256dh, auth) values (%L, ''https://push.example.invalid/direct'', ''p256dh-owner-key-material'', ''auth-owner'')', v_own_a)), 'ERR42501');
      perform pg_temp.su();
      if v_admin is not null then
        perform pg_temp.act(v_admin);
        perform pg_temp.chk('admin cannot save a push endpoint', pg_temp.val('public.save_push_subscription(''https://push.example.invalid/admin'', ''p256dh-admin-key-material'', ''auth-admin-key'', null)'), 'ERR42501');
        perform pg_temp.su();
      end if;

      perform pg_temp.chk('alert trigger function is not executable by API roles',
        pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'private' and p.proname = 'notify_owner_of_payment_request'
            and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$q$), 'rows=0');
      perform pg_temp.chk('alert recipients function is not executable by API roles',
        pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'get_owner_payment_alert_recipients'
            and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$q$), 'rows=0');
      perform pg_temp.chk('alert recipients function pins search_path',
        pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'get_owner_payment_alert_recipients'
            and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$q$), 'rows=0');
    end if;
  end;

  -- ------------------------------------------------ no-show rule (auto-settle + "not served" dispute)
  perform pg_temp.su();
  perform pg_temp.chk('settle job is not executable by API roles',
    pg_temp.probe($q$select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and p.proname in ('settle_unmarked_meals', 'no_show_window_closes_at')
        and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
             or has_function_privilege('service_role', p.oid, 'execute'))$q$), 'rows=0');
  perform pg_temp.chk('anon cannot execute raise_not_served_dispute',
    pg_temp.val($q$has_function_privilege('anon', 'public.raise_not_served_dispute(uuid,date,text,text)', 'execute')$q$), 'false');
  perform pg_temp.chk('signed-in users can execute raise_not_served_dispute',
    pg_temp.val($q$has_function_privilege('authenticated', 'public.raise_not_served_dispute(uuid,date,text,text)', 'execute')$q$), 'true');
  perform pg_temp.chk('settle job is scheduled',
    pg_temp.val($q$(select count(*) from cron.job where jobname = 'hostel-mess-settle-unmarked')$q$), '1');
  perform pg_temp.anon();
  perform pg_temp.chk('anon rpc raise_not_served_dispute',
    pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date, ''lunch'', ''audit reason'')', v_sub_a)), 'ERR42501');
  perform pg_temp.su();

  if current_setting('audit.fixtures', true) = '1' then
    declare
      ns_recent uuid; ns_plain uuid; ns_paused uuid; ns_old uuid; ns_dispute uuid;
    begin
      insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, notes)
        values (v_sub_a, current_date - 1, 'lunch', 'SCHEDULED', null, 'audit') returning id into ns_recent;
      insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, notes)
        values (v_sub_a, current_date - 3, 'breakfast', 'SCHEDULED', null, 'audit') returning id into ns_plain;
      insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, notes)
        values (v_sub_a, current_date - 3, 'lunch', 'SCHEDULED', null, 'audit') returning id into ns_paused;
      insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, notes)
        values (v_sub_a, current_date - 20, 'dinner', 'SCHEDULED', null, 'audit') returning id into ns_old;
      insert into public.meal_ledger_events (subscription_id, meal_date, meal_type, event_type, actor_id, related_event_id)
        values (v_sub_a, current_date - 3, 'lunch', 'STUDENT_PAUSED', v_stu_a, ns_paused);

      -- The owner-onboarding test above may have promoted the fixture student; the no-show checks need a student.
      update public.profiles set role = 'student' where id = v_stu_a;
      perform pg_temp.act(v_stu_a);
      perform pg_temp.chk('student rejects a too-short not-served reason',
        pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date - 1, ''lunch'', ''no'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('student cannot raise not-served after the window closed',
        pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date - 20, ''dinner'', ''I was not served'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('student cannot raise not-served for a meal they paused',
        pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date - 3, ''lunch'', ''I was not served'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('student raises not-served inside the window',
        pg_temp.val(format('(public.raise_not_served_dispute(%L, current_date - 1, ''lunch'', ''I was not served'') ->> ''already_open'')', v_sub_a)), 'false');
      perform pg_temp.chk('a retry returns the same open dispute',
        pg_temp.val(format('(public.raise_not_served_dispute(%L, current_date - 1, ''lunch'', ''I was not served'') ->> ''already_open'')', v_sub_a)), 'true');
      perform pg_temp.chk('student sees the dispute they raised',
        pg_temp.probe(format('select 1 from public.disputes where ledger_event_id = %L and raised_by = %L', ns_recent, v_stu_a)), 'rows=1');
      perform pg_temp.su();
      select d.id into ns_dispute from public.disputes d where d.ledger_event_id = ns_recent;

      perform pg_temp.act(v_stu_b);
      perform pg_temp.chk('another student cannot raise not-served on this subscription',
        pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date - 1, ''lunch'', ''I was not served'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('another student cannot see the dispute',
        pg_temp.probe(format('select 1 from public.disputes where id = %L', ns_dispute)), 'rows=0');
      perform pg_temp.su();

      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot raise a student not-served dispute',
        pg_temp.probe(format('select public.raise_not_served_dispute(%L, current_date - 1, ''lunch'', ''I was not served'')', v_sub_a)), 'ANYERR');
      perform pg_temp.chk('owner cannot mark a disputed meal served',
        pg_temp.probe(format('select public.mark_meal_served(%L, current_date - 1, ''lunch'', %L)', v_sub_a, gen_random_uuid())), 'ANYERR');
      perform pg_temp.su();

      -- nightly settlement: unmarked meals past the window are appended once; paused meals never are
      perform pg_temp.chk('settle job appends one event per unmarked meal past the window',
        pg_temp.val('private.settle_unmarked_meals()'), '2');
      perform pg_temp.chk('settle job is idempotent', pg_temp.val('private.settle_unmarked_meals()'), '0');
      perform pg_temp.chk('settled meals carry no actor and link to their slot',
        pg_temp.probe(format('select 1 from public.meal_ledger_events where event_type = ''AUTO_SETTLED_CONSUMED'' and actor_id is null and related_event_id in (%L, %L)', ns_plain, ns_old)), 'rows=2');
      perform pg_temp.chk('a paused meal is never settled',
        pg_temp.probe(format('select 1 from public.meal_ledger_events where event_type = ''AUTO_SETTLED_CONSUMED'' and related_event_id = %L', ns_paused)), 'rows=0');
      perform pg_temp.chk('a meal inside the window is not settled',
        pg_temp.probe(format('select 1 from public.meal_ledger_events where event_type = ''AUTO_SETTLED_CONSUMED'' and related_event_id = %L', ns_recent)), 'rows=0');

      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot mark a settled meal served',
        pg_temp.probe(format('select public.mark_meal_served(%L, current_date - 3, ''breakfast'', %L)', v_sub_a, gen_random_uuid())), 'ANYERR');
      perform pg_temp.chk('owner cannot mark a settled meal not served',
        pg_temp.probe(format('select public.mark_meal_not_served(%L, current_date - 3, ''breakfast'', %L)', v_sub_a, gen_random_uuid())), 'ANYERR');
      perform pg_temp.su();

      -- admin resolution appends the correction to the SCHEDULED slot
      if v_admin is not null then
        perform pg_temp.act(v_admin);
        perform pg_temp.chk('admin resolves a not-served dispute for the student',
          pg_temp.probe(format('select public.admin_resolve_dispute_for_student(%L)', ns_dispute)), 'ROWS>0');
        perform pg_temp.su();
        perform pg_temp.chk('the correction is linked to the scheduled slot and becomes its latest state',
          pg_temp.val(format('(select e.event_type from public.meal_ledger_events e where e.related_event_id = %L order by e.event_no desc limit 1)', ns_recent)), 'DISPUTE_ADJUSTMENT');
      end if;
    end;
  end if;

  -- ------------------------------------------------ My tiffin: private self-tracked meals
  declare
    tr_a uuid; tr_a2 uuid; tr_b uuid; tr_today date; tr_i int; tr_away uuid;
    tr_events bigint; tr_ledger bigint; tr_slots jsonb;
  begin
    perform pg_temp.su();
    select count(*) into tr_events from public.meal_ledger_events;
    select count(*) into tr_ledger from public.meal_ledger;
    tr_today := private.tracker_today();
    tr_slots := '[{"weekday":1,"meal_type":"lunch"},{"weekday":1,"meal_type":"dinner"},{"weekday":2,"meal_type":"lunch"}]'::jsonb;

    -- structure
    perform pg_temp.chk('tracker tables all have RLS on',
      pg_temp.val($q$(select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relname in ('personal_trackers','personal_tracker_slots','personal_tracker_away')
          and c.relrowsecurity)$q$), '3');
    perform pg_temp.chk('tracker tables have no policy open to anon',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'public'
        and tablename like 'personal_tracker%' and ('anon' = any(roles) or 'public' = any(roles)))$q$), '0');

    -- signed out
    perform pg_temp.anon();
    perform pg_temp.chk('anon select personal_trackers', pg_temp.probe('select 1 from public.personal_trackers'), 'ERR42501');
    perform pg_temp.chk('anon select personal_tracker_slots', pg_temp.probe('select 1 from public.personal_tracker_slots'), 'ERR42501');
    perform pg_temp.chk('anon select personal_tracker_away', pg_temp.probe('select 1 from public.personal_tracker_away'), 'ERR42501');
    perform pg_temp.chk('anon cannot create a tracker',
      pg_temp.probe($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', current_date, 'meals', 10, true, null, '[{"weekday":1,"meal_type":"lunch"}]'::jsonb)$q$), 'ANYERR');
    perform pg_temp.su();

    -- student A creates trackers
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('student creates a custom tracker',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit Tiffin', 'tiffin_delivery', %L, 'meals', 60, true, 350000, %L::jsonb)$q$, tr_today - 10, tr_slots)), 'rows=1');
    perform pg_temp.chk('student links a tracker to a visible mess',
      pg_temp.probe(format($q$select public.create_personal_tracker(%L, 'Audit Mess Meals', 'mess_dine_in', %L, 'days', 30, false, null, %L::jsonb)$q$, v_mess_a, tr_today, tr_slots)), 'rows=1');
    perform pg_temp.chk('tracker needs at least one meal',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', %L, 'meals', 10, true, null, '[]'::jsonb)$q$, tr_today)), 'ANYERR');
    perform pg_temp.chk('tracker rejects an unknown meal type',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', %L, 'meals', 10, true, null, '[{"weekday":1,"meal_type":"snack"}]'::jsonb)$q$, tr_today)), 'ANYERR');
    perform pg_temp.chk('tracker rejects a mess the student cannot see',
      pg_temp.probe(format($q$select public.create_personal_tracker(%L, 'Audit', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, gen_random_uuid(), tr_today, tr_slots)), 'ANYERR');
    perform pg_temp.chk('tracker rejects a plan size that does not match its unit',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', %L, 'days', 500, true, null, %L::jsonb)$q$, tr_today, tr_slots)), 'ANYERR');
    perform pg_temp.chk('tracker rejects a start date two years back',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, tr_today - 730, tr_slots)), 'ANYERR');
    perform pg_temp.chk('tracker rejects a negative price',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit', 'mess_dine_in', %L, 'meals', 10, true, -5, %L::jsonb)$q$, tr_today, tr_slots)), 'ANYERR');
    perform pg_temp.chk('student reads own trackers', pg_temp.probe('select 1 from public.personal_trackers'), 'ROWS>0');
    perform pg_temp.chk('student reads own slots', pg_temp.probe('select 1 from public.personal_tracker_slots'), 'ROWS>0');
    perform pg_temp.su();
    select t.id into tr_a from public.personal_trackers t where t.student_id = v_stu_a and t.mess_name = 'Audit Tiffin';
    select t.id into tr_a2 from public.personal_trackers t where t.student_id = v_stu_a and t.mess_name = 'Audit Mess Meals';
    perform pg_temp.chk('tracker stores one slot per weekday and meal',
      pg_temp.val(format('(select count(*) from public.personal_tracker_slots where tracker_id = %L)', tr_a)), '3');

    -- limit of 5 active trackers
    perform pg_temp.act(v_stu_a);
    for tr_i in 1..3 loop
      perform pg_temp.chk('student can add tracker #' || (tr_i + 2),
        pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit Extra %s', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, tr_i, tr_today, tr_slots)), 'rows=1');
    end loop;
    perform pg_temp.chk('a 6th active tracker is refused',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit Sixth', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, tr_today, tr_slots)), 'ANYERR');
    perform pg_temp.su();

    -- away entries and the reason rule
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('one meal today needs no reason',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_a, tr_today, tr_today)), 'rows=1');
    perform pg_temp.chk('a forgotten past meal can be marked without a reason',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'dinner')$q$, tr_a, v_stu_a, tr_today - 3, tr_today - 3)), 'rows=1');
    perform pg_temp.chk('a future meal without a reason is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_a, tr_today + 2, tr_today + 2)), 'ERR 23514');
    perform pg_temp.chk('a blank reason does not count',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', '   ')$q$, tr_a, v_stu_a, tr_today + 2, tr_today + 2)), 'ERR 23514');
    perform pg_temp.chk('a two-letter reason is too short',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', 'ab')$q$, tr_a, v_stu_a, tr_today + 2, tr_today + 2)), 'ERR 23514');
    perform pg_temp.chk('a future meal with a reason is accepted',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', '  Going home  ')$q$, tr_a, v_stu_a, tr_today + 2, tr_today + 2)), 'rows=1');
    perform pg_temp.su();
    perform pg_temp.chk('the reason is trimmed before it is stored',
      pg_temp.val(format($q$(select reason from public.personal_tracker_away where tracker_id = %L and reason is not null limit 1)$q$, tr_a)), 'Going home');
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('several days in the past without a reason are refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_a, tr_today - 6, tr_today - 5)), 'ERR 23514');
    perform pg_temp.chk('several days with a reason are accepted',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', 'Exam leave')$q$, tr_a, v_stu_a, tr_today - 6, tr_today - 5)), 'rows=1');
    perform pg_temp.chk('all meals on a day without a reason are refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date) values (%L, %L, %L, %L)$q$, tr_a, v_stu_a, tr_today - 2, tr_today - 2)), 'ERR 23514');
    perform pg_temp.chk('all meals on a day with a reason are accepted',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, reason) values (%L, %L, %L, %L, 'Fever')$q$, tr_a, v_stu_a, tr_today - 2, tr_today - 2)), 'rows=1');
    perform pg_temp.chk('an end date before the start date is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', 'Oops')$q$, tr_a, v_stu_a, tr_today - 1, tr_today - 4)), 'ERR 23514');
    perform pg_temp.chk('away days cannot start before the tracker start date',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', 'Too early')$q$, tr_a, v_stu_a, tr_today - 20, tr_today - 20)), 'ERR 23514');
    perform pg_temp.chk('a date more than 400 days ahead is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', 'Far away')$q$, tr_a, v_stu_a, tr_today + 500, tr_today + 500)), 'ERR 23514');
    perform pg_temp.chk('a reason over 200 characters is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'lunch', %L)$q$, tr_a, v_stu_a, tr_today + 3, tr_today + 3, repeat('x', 201))), 'ANYERR');
    perform pg_temp.chk('an unknown meal type is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type, reason) values (%L, %L, %L, %L, 'snack', 'Test')$q$, tr_a, v_stu_a, tr_today + 3, tr_today + 3)), 'ANYERR');
    perform pg_temp.chk('editing a single meal into a bulk entry needs a reason too',
      pg_temp.probe(format($q$update public.personal_tracker_away set to_date = %L where tracker_id = %L and from_date = %L and meal_type = 'dinner'$q$, tr_today, tr_a, tr_today - 3)), 'ERR 23514');
    perform pg_temp.chk('the student can edit the reason of an entry',
      pg_temp.probe(format($q$update public.personal_tracker_away set reason = 'Home visit' where tracker_id = %L and reason = 'Going home'$q$, tr_a)), 'rows=1');
    perform pg_temp.chk('student cannot change who owns a tracker',
      pg_temp.probe(format($q$update public.personal_trackers set student_id = %L where id = %L$q$, v_stu_b, tr_a)), 'ERR42501');
    perform pg_temp.chk('student cannot re-point a tracker to another mess',
      pg_temp.probe(format($q$update public.personal_trackers set mess_id = %L where id = %L$q$, v_mess_a, tr_a)), 'ERR42501');
    perform pg_temp.chk('student can rename and edit own tracker',
      pg_temp.probe(format($q$update public.personal_trackers set mess_name = 'Audit Tiffin 2', price_paid_minor = 400000 where id = %L$q$, tr_a)), 'rows=1');
    perform pg_temp.chk('student can undo an away entry',
      pg_temp.probe(format($q$delete from public.personal_tracker_away where tracker_id = %L and reason = 'Fever'$q$, tr_a)), 'rows=1');
    perform pg_temp.su();

    -- the 200-entry cap
    insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type)
    select tr_a2, v_stu_a, tr_today, tr_today, 'lunch' from generate_series(1, 200);
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('the 201st away entry is refused',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a2, v_stu_a, tr_today, tr_today)), 'ERR 23514');
    perform pg_temp.su();

    -- student B cannot see or touch A's tracker
    perform pg_temp.act(v_stu_b);
    perform pg_temp.chk('student B cannot read A trackers', pg_temp.probe(format('select 1 from public.personal_trackers where id = %L', tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot read A slots', pg_temp.probe(format('select 1 from public.personal_tracker_slots where tracker_id = %L', tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot read A away entries', pg_temp.probe(format('select 1 from public.personal_tracker_away where tracker_id = %L', tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot update A tracker', pg_temp.probe(format($q$update public.personal_trackers set mess_name = 'Hacked' where id = %L$q$, tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot delete A tracker', pg_temp.probe(format('delete from public.personal_trackers where id = %L', tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot update A away entry', pg_temp.probe(format($q$update public.personal_tracker_away set reason = 'Hacked' where tracker_id = %L$q$, tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot delete A away entry', pg_temp.probe(format('delete from public.personal_tracker_away where tracker_id = %L', tr_a)), 'DENY');
    perform pg_temp.chk('student B cannot add an away entry to A tracker (as A)',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_a, tr_today, tr_today)), 'ANYERR');
    perform pg_temp.chk('student B cannot add an away entry to A tracker (as B)',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_b, tr_today, tr_today)), 'ANYERR');
    perform pg_temp.chk('student B cannot add a slot to A tracker',
      pg_temp.probe(format($q$insert into public.personal_tracker_slots (tracker_id, student_id, weekday, meal_type) values (%L, %L, 5, 'breakfast')$q$, tr_a, v_stu_b)), 'ANYERR');
    perform pg_temp.chk('student B can create a tracker of their own',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit B Tiffin', 'mess_dine_in', %L, 'meals', 30, true, null, %L::jsonb)$q$, tr_today, tr_slots)), 'rows=1');
    perform pg_temp.chk('student B sees only their own tracker',
      pg_temp.val($q$(select count(*) from public.personal_trackers)$q$), '1');
    perform pg_temp.su();

    -- owners and admins cannot see or create trackers
    perform pg_temp.act(v_own_a);
    perform pg_temp.chk('owner cannot read trackers', pg_temp.probe('select 1 from public.personal_trackers'), 'DENY');
    perform pg_temp.chk('owner cannot read away entries', pg_temp.probe('select 1 from public.personal_tracker_away'), 'DENY');
    perform pg_temp.chk('owner cannot create a tracker',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Owner try', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, tr_today, tr_slots)), 'ANYERR');
    perform pg_temp.chk('owner cannot insert a tracker row',
      pg_temp.probe(format($q$insert into public.personal_trackers (student_id, mess_name, start_date, plan_quantity) values (%L, 'Owner try', %L, 10)$q$, v_own_a, tr_today)), 'ERR42501');
    perform pg_temp.su();
    if v_admin is not null then
      update public.profiles set role = 'admin' where id = v_admin;
      perform pg_temp.act(v_admin);
      perform pg_temp.chk('admin cannot read trackers', pg_temp.probe('select 1 from public.personal_trackers'), 'DENY');
      perform pg_temp.chk('admin cannot read away entries', pg_temp.probe('select 1 from public.personal_tracker_away'), 'DENY');
      perform pg_temp.su();
    end if;

    -- ended trackers are frozen; deleting a tracker removes its rows
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('student can end a tracker',
      pg_temp.probe(format($q$update public.personal_trackers set status = 'ended' where id = %L$q$, tr_a)), 'rows=1');
    perform pg_temp.chk('an ended tracker takes no new away entries',
      pg_temp.probe(format($q$insert into public.personal_tracker_away (tracker_id, student_id, from_date, to_date, meal_type) values (%L, %L, %L, %L, 'lunch')$q$, tr_a, v_stu_a, tr_today, tr_today)), 'ERR 23514');
    perform pg_temp.chk('an ended tracker frees a place under the limit',
      pg_temp.probe(format($q$select public.create_personal_tracker(null, 'Audit Sixth', 'mess_dine_in', %L, 'meals', 10, true, null, %L::jsonb)$q$, tr_today, tr_slots)), 'rows=1');
    perform pg_temp.chk('student can delete a tracker',
      pg_temp.probe(format('delete from public.personal_trackers where id = %L', tr_a)), 'rows=1');
    perform pg_temp.su();
    perform pg_temp.chk('deleting a tracker removes its slots',
      pg_temp.val(format('(select count(*) from public.personal_tracker_slots where tracker_id = %L)', tr_a)), '0');
    perform pg_temp.chk('deleting a tracker removes its away entries',
      pg_temp.val(format('(select count(*) from public.personal_tracker_away where tracker_id = %L)', tr_a)), '0');

    -- the verified ledger is untouched
    perform pg_temp.chk('trackers never write to meal_ledger_events',
      pg_temp.val('(select count(*) from public.meal_ledger_events)'), tr_events::text);
    perform pg_temp.chk('trackers never write to meal_ledger',
      pg_temp.val('(select count(*) from public.meal_ledger)'), tr_ledger::text);
  end;

  -- ------------------------------------------------ Profile details: private optional personal info
  declare
    pd_a_before bigint;
  begin
    perform pg_temp.su();
    -- structure
    perform pg_temp.chk('profile_details has RLS on',
      pg_temp.val($q$(select relrowsecurity from pg_class where oid = 'public.profile_details'::regclass)$q$), 'true');
    perform pg_temp.chk('profile_details has no policy open to anon or public',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'public' and tablename = 'profile_details'
        and ('anon' = any(roles) or 'public' = any(roles)))$q$), '0');
    perform pg_temp.chk('profile_details has exactly three policies (select, insert, update)',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'public' and tablename = 'profile_details')$q$), '3');
    perform pg_temp.chk('profile_details has no delete policy',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'public' and tablename = 'profile_details' and cmd in ('DELETE', 'ALL'))$q$), '0');
    select count(*) into pd_a_before from public.profile_details where user_id in (v_stu_a, v_stu_b, v_own_a);
    perform pg_temp.chk('profile-pictures bucket exists and is private',
      pg_temp.val($q$(select public from storage.buckets where id = 'profile-pictures')$q$), 'false');
    perform pg_temp.chk('profile-pictures bucket allows only webp and jpeg up to 1 MB',
      pg_temp.val($q$(select file_size_limit::text || ':' || array_to_string(allowed_mime_types, ',') from storage.buckets where id = 'profile-pictures')$q$),
      '1048576:image/webp,image/jpeg');
    perform pg_temp.chk('profile-pictures has exactly three storage policies (insert, select, delete)',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'profile_pictures_%')$q$), '3');
    perform pg_temp.chk('profile-pictures storage policies are for signed-in people only',
      pg_temp.val($q$(select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'profile_pictures_%'
        and roles <> array['authenticated']::name[])$q$), '0');

    -- signed-out visitors
    perform pg_temp.anon();
    perform pg_temp.chk('signed-out visitor cannot read profile details', pg_temp.probe('select 1 from public.profile_details'), 'ERR42501');
    perform pg_temp.chk('signed-out visitor cannot insert profile details',
      pg_temp.probe(format($q$insert into public.profile_details (user_id, city) values (%L, 'Ranchi')$q$, v_stu_a)), 'ERR42501');
    perform pg_temp.su();

    -- student A writes their own row and the rules hold
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('student can add their own details',
      pg_temp.probe(format($q$insert into public.profile_details (user_id, phone, bio, hostel_name, city, area, food_preference)
        values (%L, '9876543210', 'BSc student', 'Block C Hostel', 'Ranchi', 'Morabadi', 'veg')$q$, v_stu_a)), 'rows=1');
    perform pg_temp.chk('student can read their own details',
      pg_temp.val($q$(select count(*) from public.profile_details)$q$), '1');
    perform pg_temp.chk('student can update their own details',
      pg_temp.probe($q$update public.profile_details set city = 'Jamshedpur' where user_id = (select auth.uid())$q$), 'rows=1');
    perform pg_temp.chk('a picture path in the own folder is accepted',
      pg_temp.probe(format($q$update public.profile_details set avatar_path = %L where user_id = (select auth.uid())$q$,
        v_stu_a::text || '/avatar-11111111-2222-3333-4444-555555555555.webp')), 'rows=1');
    perform pg_temp.chk('a picture path in someone else folder is refused',
      pg_temp.probe(format($q$update public.profile_details set avatar_path = %L where user_id = (select auth.uid())$q$,
        v_stu_b::text || '/avatar-11111111-2222-3333-4444-555555555555.webp')), 'ERR 23514');
    perform pg_temp.chk('a picture path with a wrong shape is refused',
      pg_temp.probe(format($q$update public.profile_details set avatar_path = %L where user_id = (select auth.uid())$q$,
        v_stu_a::text || '/../' || v_stu_b::text || '/avatar-11111111-2222-3333-4444-555555555555.webp')), 'ERR 23514');
    perform pg_temp.chk('a picture path with a wrong extension is refused',
      pg_temp.probe(format($q$update public.profile_details set avatar_path = %L where user_id = (select auth.uid())$q$,
        v_stu_a::text || '/avatar-11111111-2222-3333-4444-555555555555.svg')), 'ERR 23514');
    perform pg_temp.chk('the picture can be removed again',
      pg_temp.probe($q$update public.profile_details set avatar_path = null where user_id = (select auth.uid())$q$), 'rows=1');
    perform pg_temp.chk('a phone with letters is refused',
      pg_temp.probe($q$update public.profile_details set phone = '98765abc10' where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('a phone that is too short is refused',
      pg_temp.probe($q$update public.profile_details set phone = '12345' where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('an international phone with a plus is accepted',
      pg_temp.probe($q$update public.profile_details set phone = '+919876543210' where user_id = (select auth.uid())$q$), 'rows=1');
    perform pg_temp.chk('an empty bio is refused (blank boxes are stored as null)',
      pg_temp.probe($q$update public.profile_details set bio = '' where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('a padded city is refused',
      pg_temp.probe($q$update public.profile_details set city = ' Ranchi ' where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('a bio over 300 characters is refused',
      pg_temp.probe($q$update public.profile_details set bio = repeat('a', 301) where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('an unknown food preference is refused',
      pg_temp.probe($q$update public.profile_details set food_preference = 'vegan_only' where user_id = (select auth.uid())$q$), 'ERR 23514');
    perform pg_temp.chk('a box can be cleared back to null',
      pg_temp.probe($q$update public.profile_details set bio = null where user_id = (select auth.uid())$q$), 'rows=1');
    perform pg_temp.chk('the owner of the row cannot be changed',
      pg_temp.probe(format($q$update public.profile_details set user_id = %L where user_id = %L$q$, v_stu_b, v_stu_a)), 'ERR42501');
    perform pg_temp.chk('student cannot delete their details row (the account owns it)',
      pg_temp.probe($q$delete from public.profile_details where user_id = (select auth.uid())$q$), 'DENY');
    perform pg_temp.chk('student cannot add details for another account',
      pg_temp.probe(format($q$insert into public.profile_details (user_id, city) values (%L, 'Ranchi')$q$, v_stu_b)), 'ERR42501');
    perform pg_temp.su();

    -- student B cannot see or touch A's row
    perform pg_temp.act(v_stu_b);
    perform pg_temp.chk('student B cannot read A details', pg_temp.probe(format('select 1 from public.profile_details where user_id = %L', v_stu_a)), 'DENY');
    perform pg_temp.chk('student B cannot update A details',
      pg_temp.probe(format($q$update public.profile_details set city = 'Hacked' where user_id = %L$q$, v_stu_a)), 'DENY');
    perform pg_temp.chk('student B cannot delete A details', pg_temp.probe(format('delete from public.profile_details where user_id = %L', v_stu_a)), 'DENY');
    perform pg_temp.chk('student B sees no details rows of their own yet',
      pg_temp.val($q$(select count(*) from public.profile_details)$q$), '0');
    perform pg_temp.su();

    -- an owner whose student is subscribed still cannot read the phone
    perform pg_temp.act(v_own_a);
    perform pg_temp.chk('owner cannot read any student details',
      pg_temp.val(format($q$(select count(*) from public.profile_details where user_id = %L)$q$, v_stu_a)), '0');
    perform pg_temp.chk('owner can keep their own details',
      pg_temp.probe(format($q$insert into public.profile_details (user_id, city, bio) values (%L, 'Ranchi', 'Running a mess since 2019')$q$, v_own_a)), 'rows=1');
    perform pg_temp.chk('owner reads only their own row',
      pg_temp.val($q$(select count(*) from public.profile_details)$q$), '1');
    perform pg_temp.su();

    -- admins have no special access
    if v_admin is not null then
      perform pg_temp.act(v_admin);
      perform pg_temp.chk('admin cannot read anyone else details',
        pg_temp.val(format($q$(select count(*) from public.profile_details where user_id in (%L, %L))$q$, v_stu_a, v_own_a)), '0');
      perform pg_temp.su();
    end if;

    -- profile-pictures storage: own folder only
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('student can upload a picture to their own folder',
      pg_temp.probe(format($q$insert into storage.objects (bucket_id, name, owner_id) values ('profile-pictures', %L, %L)$q$,
        v_stu_a::text || '/avatar-11111111-2222-3333-4444-555555555555.webp', v_stu_a::text)), 'rows=1');
    perform pg_temp.chk('student can read their own picture',
      pg_temp.val($q$(select count(*) from storage.objects where bucket_id = 'profile-pictures')$q$), '1');
    perform pg_temp.chk('student cannot upload into someone else folder',
      pg_temp.probe(format($q$insert into storage.objects (bucket_id, name, owner_id) values ('profile-pictures', %L, %L)$q$,
        v_stu_b::text || '/avatar-aaaaaaaa-2222-3333-4444-555555555555.webp', v_stu_a::text)), 'ERR 42501');
    perform pg_temp.chk('student cannot upload outside any account folder',
      pg_temp.probe(format($q$insert into storage.objects (bucket_id, name, owner_id) values ('profile-pictures', %L, %L)$q$,
        'avatar-bbbbbbbb-2222-3333-4444-555555555555.webp', v_stu_a::text)), 'ERR 42501');
    perform pg_temp.su();

    perform pg_temp.act(v_stu_b);
    perform pg_temp.chk('student B cannot see student A picture',
      pg_temp.val($q$(select count(*) from storage.objects where bucket_id = 'profile-pictures')$q$), '0');
    perform pg_temp.chk('student B cannot delete student A picture',
      pg_temp.probe(format($q$delete from storage.objects where bucket_id = 'profile-pictures' and name like %L$q$, v_stu_a::text || '/%')), 'DENY');
    perform pg_temp.su();

    perform pg_temp.act(v_own_a);
    perform pg_temp.chk('owner cannot see a student picture',
      pg_temp.val($q$(select count(*) from storage.objects where bucket_id = 'profile-pictures')$q$), '0');
    perform pg_temp.su();

    if v_admin is not null then
      perform pg_temp.act(v_admin);
      perform pg_temp.chk('admin cannot see a student picture',
        pg_temp.val($q$(select count(*) from storage.objects where bucket_id = 'profile-pictures')$q$), '0');
      perform pg_temp.su();
    end if;

    perform pg_temp.anon();
    perform pg_temp.chk('signed-out visitor cannot see any profile picture',
      pg_temp.val($q$(select count(*) from storage.objects where bucket_id = 'profile-pictures')$q$), '0');
    perform pg_temp.chk('signed-out visitor cannot upload a profile picture',
      pg_temp.probe(format($q$insert into storage.objects (bucket_id, name) values ('profile-pictures', %L)$q$,
        v_stu_a::text || '/avatar-cccccccc-2222-3333-4444-555555555555.webp')), 'ERR 42501');
    perform pg_temp.su();

    -- Supabase blocks direct SQL deletes on storage.objects for every role (storage.protect_delete, 42501);
    -- real deletes go through the Storage API, which applies profile_pictures_own_delete (counted above).

    -- the row follows the account
    perform pg_temp.chk('details rows exist only for the accounts that wrote them',
      pg_temp.val($q$(select count(*) from public.profile_details)$q$)::text, (pd_a_before + 2)::text);
  end;

  -- ------------------------------------------------ Listing requests: claim or remove an imported listing
  declare
    lr_claim uuid; lr_remove uuid;
    lr_req_a uuid; lr_req_b uuid; lr_req_rm uuid;
  begin
    perform pg_temp.su();
    insert into public.messes (owner_id, name, status, admin_managed)
      values (null, 'Audit imported claim', 'approved', true) returning id into lr_claim;
    insert into public.messes (owner_id, name, status, admin_managed)
      values (null, 'Audit imported removal', 'approved', true) returning id into lr_remove;

    perform pg_temp.chk('listing_requests has RLS on',
      pg_temp.val($q$(select relrowsecurity from pg_class where oid = 'public.listing_requests'::regclass)$q$), 'true');
    perform pg_temp.chk('authenticated has no write privilege on listing_requests',
      pg_temp.val($q$(has_table_privilege('authenticated', 'public.listing_requests', 'insert')
        or has_table_privilege('authenticated', 'public.listing_requests', 'update')
        or has_table_privilege('authenticated', 'public.listing_requests', 'delete'))$q$), 'false');
    perform pg_temp.chk('anon has no privilege on listing_requests',
      pg_temp.val($q$(has_table_privilege('anon', 'public.listing_requests', 'select')
        or has_table_privilege('anon', 'public.listing_requests', 'insert'))$q$), 'false');
    perform pg_temp.chk('private listing-request functions are not executable by anon',
      pg_temp.val($q$(has_function_privilege('anon', 'private.submit_listing_request(uuid,text,text,text)', 'execute')
        or has_function_privilege('anon', 'private.admin_decide_listing_request(uuid,boolean,text)', 'execute')
        or has_function_privilege('anon', 'public.submit_listing_request(uuid,text,text,text)', 'execute')
        or has_function_privilege('anon', 'public.admin_decide_listing_request(uuid,boolean,text)', 'execute')
        or has_function_privilege('anon', 'public.admin_list_listing_requests()', 'execute'))$q$), 'false');

    -- signed-out visitor
    perform pg_temp.anon();
    perform pg_temp.chk('signed-out visitor cannot read listing requests',
      pg_temp.probe('select 1 from public.listing_requests'), 'ERR 42501');
    perform pg_temp.chk('signed-out visitor cannot submit a listing request',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'audit removal request', '9000000001')$q$, lr_remove)), 'ERR 42501');
    perform pg_temp.su();

    -- student: removal only
    perform pg_temp.act(v_stu_a);
    perform pg_temp.chk('student cannot ask to claim a listing',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'claim', 'audit claim by a student', '9000000001')$q$, lr_claim)), 'ANYERR');
    perform pg_temp.chk('student can ask to remove an imported listing',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'This is not a real mess any more', '9000000001')$q$, lr_remove)), 'rows=1');
    perform pg_temp.chk('the same removal request cannot be sent twice while pending',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'This is not a real mess any more', '9000000001')$q$, lr_remove)), 'ANYERR');
    perform pg_temp.chk('details shorter than 10 characters are refused',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'too short', '9000000001')$q$, lr_claim)), 'ANYERR');
    perform pg_temp.chk('a phone that is not 10 to 15 digits is refused',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'long enough details here', '12345')$q$, lr_claim)), 'ANYERR');
    perform pg_temp.chk('an unknown request kind is refused',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'delete', 'long enough details here', '9000000001')$q$, lr_claim)), 'ANYERR');
    perform pg_temp.chk('a normal owned mess cannot be the subject of a request',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'long enough details here', '9000000001')$q$, v_mess_a)), 'ANYERR');
    perform pg_temp.chk('student reads only their own request',
      pg_temp.val($q$(select count(*) from public.listing_requests)$q$), '1');
    perform pg_temp.chk('student cannot insert a request directly',
      pg_temp.probe(format($q$insert into public.listing_requests (mess_id, requester_id, kind, details, contact_phone) values (%L, %L, 'removal', 'direct insert attempt', '9000000001')$q$, lr_claim, v_stu_a)), 'ERR 42501');
    perform pg_temp.chk('student cannot edit a request',
      pg_temp.probe($q$update public.listing_requests set status = 'approved'$q$), 'ERR 42501');
    perform pg_temp.chk('student cannot delete a request',
      pg_temp.probe($q$delete from public.listing_requests$q$), 'ERR 42501');
    perform pg_temp.chk('student cannot use the admin list',
      pg_temp.probe('select * from public.admin_list_listing_requests()'), 'ANYERR');
    perform pg_temp.chk('student cannot decide a request',
      pg_temp.probe(format($q$select public.admin_decide_listing_request(%L, true, null)$q$, gen_random_uuid())), 'ANYERR');
    perform pg_temp.su();
    select r.id into lr_req_rm from public.listing_requests r where r.requester_id = v_stu_a and r.mess_id = lr_remove;

    perform pg_temp.act(v_stu_b);
    perform pg_temp.chk('another student sees no requests', pg_temp.val($q$(select count(*) from public.listing_requests)$q$), '0');
    perform pg_temp.su();

    -- two owners compete for one listing
    perform pg_temp.act(v_own_a);
    perform pg_temp.chk('owner can ask to claim an imported listing',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'claim', 'I run this mess, call the listed number', '9000000002')$q$, lr_claim)), 'rows=1');
    perform pg_temp.chk('owner cannot see the student request',
      pg_temp.val($q$(select count(*) from public.listing_requests)$q$), '1');
    perform pg_temp.su();
    perform pg_temp.act(v_own_b);
    perform pg_temp.chk('a second owner can also ask to claim it',
      pg_temp.probe(format($q$select public.submit_listing_request(%L, 'claim', 'I also run this mess, call me', '9000000003')$q$, lr_claim)), 'rows=1');
    perform pg_temp.su();
    select r.id into lr_req_a from public.listing_requests r where r.requester_id = v_own_a and r.mess_id = lr_claim;
    select r.id into lr_req_b from public.listing_requests r where r.requester_id = v_own_b and r.mess_id = lr_claim;

    if v_admin is not null then
      perform pg_temp.act(v_own_a);
      perform pg_temp.chk('owner cannot decide a request',
        pg_temp.probe(format($q$select public.admin_decide_listing_request(%L, true, null)$q$, lr_req_a)), 'ANYERR');
      perform pg_temp.su();

      perform pg_temp.act(v_admin);
      perform pg_temp.chk('admin reads every request', pg_temp.val($q$(select count(*) from public.listing_requests)$q$), '3');
      perform pg_temp.chk('admin lists requests with requester details',
        pg_temp.val($q$(select count(*) from public.admin_list_listing_requests() where requester_email is not null)$q$), '3');
      perform pg_temp.chk('admin cannot submit a request',
        pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'long enough details here', '9000000001')$q$, lr_claim)), 'ANYERR');
      perform pg_temp.chk('a rejection needs a reason',
        pg_temp.probe(format($q$select public.admin_decide_listing_request(%L, false, null)$q$, lr_req_b)), 'ANYERR');
      perform pg_temp.chk('admin approves the first claim',
        pg_temp.val(format($q$public.admin_decide_listing_request(%L, true, 'Called the listed number')$q$, lr_req_a)), 'approved');
      perform pg_temp.chk('an approved request cannot be decided again',
        pg_temp.probe(format($q$select public.admin_decide_listing_request(%L, true, null)$q$, lr_req_a)), 'ANYERR');
      perform pg_temp.chk('the competing claim was closed automatically',
        pg_temp.val(format($q$(select status from public.listing_requests where id = %L)$q$, lr_req_b)), 'rejected');
      perform pg_temp.chk('the competing claim carries a reason',
        pg_temp.val(format($q$(select decision_note is not null and decided_by is not null from public.listing_requests where id = %L)$q$, lr_req_b)), 'true');
      perform pg_temp.chk('an approved claim moves the listing to the owner',
        pg_temp.val(format($q$(select owner_id::text || '/' || admin_managed::text from public.messes where id = %L)$q$, lr_claim)), v_own_a::text || '/false');
      perform pg_temp.su();

      perform pg_temp.act(v_stu_b);
      perform pg_temp.chk('the claimed listing is still visible to students',
        pg_temp.val(format($q$(select count(*) from public.messes where id = %L)$q$, lr_claim)), '1');
      perform pg_temp.su();

      -- a removal cannot be requested for a listing that now has an owner
      perform pg_temp.act(v_stu_a);
      perform pg_temp.chk('a claimed listing can no longer be a removal target',
        pg_temp.probe(format($q$select public.submit_listing_request(%L, 'removal', 'long enough details here', '9000000001')$q$, lr_claim)), 'ANYERR');
      perform pg_temp.su();

      perform pg_temp.act(v_admin);
      perform pg_temp.chk('admin approves the removal',
        pg_temp.val(format($q$public.admin_decide_listing_request(%L, true, null)$q$, lr_req_rm)), 'approved');
      perform pg_temp.su();
      perform pg_temp.chk('an approved removal hides the listing (banned, not deleted)',
        pg_temp.val(format($q$(select status from public.messes where id = %L)$q$, lr_remove)), 'banned');
      perform pg_temp.act(v_stu_b);
      perform pg_temp.chk('students can no longer see a removed listing',
        pg_temp.val(format($q$(select count(*) from public.messes where id = %L)$q$, lr_remove)), '0');
      perform pg_temp.su();
      perform pg_temp.anon();
      perform pg_temp.chk('signed-out visitors can no longer see a removed listing',
        pg_temp.val(format($q$(select count(*) from public.messes where id = %L)$q$, lr_remove)), '0');
      perform pg_temp.su();
    end if;
  end;

  perform pg_temp.su();
  raise exception E'RLS_AUDIT total=% failed=%\n%',
    coalesce(nullif(current_setting('audit.total', true), ''), '0'),
    coalesce(nullif(current_setting('audit.fail', true), ''), '0'),
    coalesce(current_setting('audit.report', true), '');
end
$audit$;
