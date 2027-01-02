-- Claim or remove an imported (admin-managed) listing.
--
-- * A mess owner asks to CLAIM an imported listing; an admin checks ownership by calling the number
--   printed in the directory, then approves. Approval moves the listing to the claimant
--   (owner_id = claimant, admin_managed = false). Nobody is promoted here: only an account that is
--   already a mess_owner (through become_mess_owner) may claim.
-- * Any signed-in student or owner asks to REMOVE an imported listing; approval hides it by setting
--   the status to 'banned' (manual, never reversed automatically). Nothing is deleted.
-- * Requests are written only by the functions below; nobody can insert, update or delete rows directly.

create table public.listing_requests (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references public.messes (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  details text not null,
  contact_phone text not null,
  status text not null default 'pending',
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  constraint listing_requests_kind_check check (kind in ('claim', 'removal')),
  constraint listing_requests_status_check check (status in ('pending', 'approved', 'rejected')),
  constraint listing_requests_details_check
    check (details = btrim(details) and char_length(details) between 10 and 500),
  constraint listing_requests_phone_check check (contact_phone ~ '^\+?[0-9]{10,15}$'),
  constraint listing_requests_note_check
    check (decision_note is null or (decision_note = btrim(decision_note) and char_length(decision_note) between 3 and 300)),
  constraint listing_requests_decision_consistency
    check ((status = 'pending' and decided_at is null) or (status <> 'pending' and decided_at is not null))
);

comment on table public.listing_requests is
  'Requests to claim or remove an imported listing. Written only by submit_listing_request and admin_decide_listing_request.';

create unique index listing_requests_one_pending_uidx
  on public.listing_requests (requester_id, mess_id, kind)
  where status = 'pending';
create index listing_requests_mess_idx on public.listing_requests (mess_id);
create index listing_requests_status_created_idx on public.listing_requests (status, created_at desc);

alter table public.listing_requests enable row level security;

revoke all on table public.listing_requests from public, anon, authenticated;
grant select on table public.listing_requests to authenticated;

create policy listing_requests_select_own
  on public.listing_requests
  for select
  to authenticated
  using (requester_id = (select auth.uid()));

create policy listing_requests_select_admin
  on public.listing_requests
  for select
  to authenticated
  using ((select private.is_current_user_admin()));

-- ---------------------------------------------------------------------------------------------
-- Submit (student: removal only; mess owner: claim or removal)
-- ---------------------------------------------------------------------------------------------
create or replace function private.submit_listing_request(
  p_mess_id uuid,
  p_kind text,
  p_details text,
  p_contact_phone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_role text;
  v_details text := btrim(coalesce(p_details, ''));
  v_phone text := btrim(coalesce(p_contact_phone, ''));
  v_managed boolean;
  v_status text;
  v_pending bigint;
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;

  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_role is null or v_role not in ('student', 'mess_owner') then
    raise exception 'STUDENT_OR_OWNER_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if p_kind is null or p_kind not in ('claim', 'removal') then
    raise exception 'INVALID_REQUEST_KIND' using errcode = '22023';
  end if;
  if p_kind = 'claim' and v_role <> 'mess_owner' then
    raise exception 'OWNER_ROLE_REQUIRED_TO_CLAIM' using errcode = '42501';
  end if;

  if char_length(v_details) < 10 or char_length(v_details) > 500
     or v_phone !~ '^\+?[0-9]{10,15}$' then
    raise exception 'INVALID_REQUEST_DETAILS' using errcode = '22023';
  end if;

  select m.admin_managed, m.status into v_managed, v_status
  from public.messes m where m.id = p_mess_id;
  if v_managed is distinct from true or v_status is distinct from 'approved' then
    raise exception 'LISTING_NOT_AVAILABLE' using errcode = '22023';
  end if;

  select count(*) into v_pending
  from public.listing_requests r where r.requester_id = v_user_id and r.status = 'pending';
  if v_pending >= 5 then
    raise exception 'TOO_MANY_PENDING_REQUESTS' using errcode = '22023';
  end if;

  begin
    insert into public.listing_requests (mess_id, requester_id, kind, details, contact_phone)
    values (p_mess_id, v_user_id, p_kind, v_details, v_phone)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'REQUEST_ALREADY_PENDING' using errcode = '23505';
  end;

  return v_id;
end;
$$;
revoke all on function private.submit_listing_request(uuid, text, text, text) from public, anon, authenticated;
grant execute on function private.submit_listing_request(uuid, text, text, text) to authenticated;

create or replace function public.submit_listing_request(
  p_mess_id uuid,
  p_kind text,
  p_details text,
  p_contact_phone text
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.submit_listing_request(p_mess_id, p_kind, p_details, p_contact_phone);
$$;
revoke all on function public.submit_listing_request(uuid, text, text, text) from public, anon;
grant execute on function public.submit_listing_request(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Admin: list (pending first, then the most recent decisions)
-- ---------------------------------------------------------------------------------------------
create or replace function private.admin_list_listing_requests()
returns table (
  request_id uuid,
  kind text,
  status text,
  mess_id uuid,
  mess_name text,
  mess_area text,
  listed_phone text,
  requester_name text,
  requester_email text,
  requester_role text,
  contact_phone text,
  details text,
  created_at timestamptz,
  decided_at timestamptz,
  decision_note text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  if (select auth.uid()) is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  select p.role into v_role from public.profiles p where p.id = (select auth.uid());
  if v_role is distinct from 'admin' then
    raise exception 'ADMIN_ROLE_REQUIRED' using errcode = '42501';
  end if;

  return query
  select r.id, r.kind, r.status, r.mess_id, m.name,
         coalesce(nullif(btrim(m.location), ''), nullif(btrim(m.address_line), '')),
         coalesce(m.phone_number, m.contact_phone),
         coalesce(rp.full_name, 'Unnamed'), u.email::text, rp.role,
         r.contact_phone, r.details, r.created_at, r.decided_at, r.decision_note
  from public.listing_requests r
  join public.messes m on m.id = r.mess_id
  join public.profiles rp on rp.id = r.requester_id
  left join auth.users u on u.id = r.requester_id
  order by (r.status = 'pending') desc, coalesce(r.decided_at, r.created_at) desc
  limit 100;
end;
$$;
revoke all on function private.admin_list_listing_requests() from public, anon, authenticated;
grant execute on function private.admin_list_listing_requests() to authenticated;

create or replace function public.admin_list_listing_requests()
returns table (
  request_id uuid,
  kind text,
  status text,
  mess_id uuid,
  mess_name text,
  mess_area text,
  listed_phone text,
  requester_name text,
  requester_email text,
  requester_role text,
  contact_phone text,
  details text,
  created_at timestamptz,
  decided_at timestamptz,
  decision_note text
)
language sql
security invoker
set search_path = ''
as $$
  select * from private.admin_list_listing_requests();
$$;
revoke all on function public.admin_list_listing_requests() from public, anon;
grant execute on function public.admin_list_listing_requests() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Admin: approve or reject
-- ---------------------------------------------------------------------------------------------
create or replace function private.admin_decide_listing_request(
  p_request_id uuid,
  p_approve boolean,
  p_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_role text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_req public.listing_requests%rowtype;
  v_requester_role text;
  v_managed boolean;
  v_owner uuid;
  v_new_status text;
begin
  if v_admin is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  select p.role into v_role from public.profiles p where p.id = v_admin;
  if v_role is distinct from 'admin' then
    raise exception 'ADMIN_ROLE_REQUIRED' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'INVALID_DECISION' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) not between 3 and 300 then
    raise exception 'INVALID_DECISION_NOTE' using errcode = '22023';
  end if;
  if p_approve = false and v_note is null then
    raise exception 'REJECTION_NOTE_REQUIRED' using errcode = '22023';
  end if;

  select * into v_req from public.listing_requests r where r.id = p_request_id and r.status = 'pending' for update;
  if not found then
    raise exception 'REQUEST_NOT_PENDING' using errcode = '22023';
  end if;

  if p_approve then
    -- Lock the listing so two admins cannot decide competing requests at once.
    select m.admin_managed, m.owner_id into v_managed, v_owner
    from public.messes m where m.id = v_req.mess_id for update;
    if v_managed is distinct from true or v_owner is not null then
      raise exception 'LISTING_NO_LONGER_UNCLAIMED' using errcode = '22023';
    end if;

    if v_req.kind = 'claim' then
      select p.role into v_requester_role from public.profiles p where p.id = v_req.requester_id;
      if v_requester_role is distinct from 'mess_owner' then
        raise exception 'REQUESTER_NOT_OWNER' using errcode = '22023';
      end if;
      update public.messes set owner_id = v_req.requester_id, admin_managed = false
      where id = v_req.mess_id;
    else
      update public.messes set status = 'banned' where id = v_req.mess_id;
    end if;

    -- The listing is settled, so every other open request about it is closed with a reason.
    update public.listing_requests
    set status = 'rejected', decided_by = v_admin, decided_at = now(),
        decision_note = case when v_req.kind = 'claim'
          then 'This listing was claimed by another request.'
          else 'This listing was removed by another request.' end
    where mess_id = v_req.mess_id and status = 'pending' and id <> v_req.id;
  end if;

  v_new_status := case when p_approve then 'approved' else 'rejected' end;
  update public.listing_requests
  set status = v_new_status, decided_by = v_admin, decided_at = now(), decision_note = v_note
  where id = v_req.id;

  return v_new_status;
end;
$$;
revoke all on function private.admin_decide_listing_request(uuid, boolean, text) from public, anon, authenticated;
grant execute on function private.admin_decide_listing_request(uuid, boolean, text) to authenticated;

create or replace function public.admin_decide_listing_request(
  p_request_id uuid,
  p_approve boolean,
  p_note text
)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.admin_decide_listing_request(p_request_id, p_approve, p_note);
$$;
revoke all on function public.admin_decide_listing_request(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_listing_request(uuid, boolean, text) to authenticated;
