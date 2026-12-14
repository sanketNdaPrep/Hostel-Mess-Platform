-- Task 3 (hardening roadmap): reviews permissions and privacy.
--
-- Problem 1: the authenticated role had no table privileges on public.reviews, so
--   submitting a review, reading your own review, and both rating RPCs failed with
--   "permission denied for table reviews". That includes get_top_rated_approved_messes,
--   which the student discovery listing calls.
-- Problem 2: the SELECT policy let every signed-in user read every review row,
--   including student_id.

-- 1) Minimal table privileges. Reviews are immutable once written: no UPDATE or DELETE.
--    INSERT is limited to the four columns a student supplies, so id and created_at
--    always come from the database defaults.
grant select on public.reviews to authenticated;
grant insert (student_id, mess_id, rating, comment) on public.reviews to authenticated;

-- 2) Students can read only their own review rows.
drop policy if exists reviews_select_authenticated on public.reviews;
drop policy if exists reviews_select_own on public.reviews;
create policy reviews_select_own
  on public.reviews
  for select
  to authenticated
  using (student_id = (select auth.uid()));

-- 3) Aggregate-only helper that can see every row. It returns ratings and counts,
--    never reviewer identities or comments. It lives in the private schema, which
--    is not exposed through the REST API.
grant usage on schema private to authenticated;

create or replace function private.mess_rating_stats(p_mess_ids uuid[] default null)
returns table (mess_id uuid, average_rating numeric, review_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select r.mess_id, round(avg(r.rating)::numeric, 1), count(*)::bigint
  from public.reviews r
  where p_mess_ids is null or r.mess_id = any(p_mess_ids)
  group by r.mess_id;
$$;

revoke all on function private.mess_rating_stats(uuid[]) from public, anon;
grant execute on function private.mess_rating_stats(uuid[]) to authenticated;

comment on function private.mess_rating_stats(uuid[]) is
  'SECURITY DEFINER aggregate-only helper: returns average rating and review count per mess, never reviewer identity or comments. NULL argument means all messes.';

-- 4) Public RPCs keep their exact signatures, results and SECURITY INVOKER behaviour,
--    but read ratings through the helper instead of the reviews table.
create or replace function public.get_mess_rating_summary(p_mess_ids uuid[])
returns table (mess_id uuid, average_rating numeric, review_count bigint)
language sql
stable
set search_path = ''
as $$
  select s.mess_id, s.average_rating, s.review_count
  from private.mess_rating_stats(coalesce(p_mess_ids, array[]::uuid[])) s;
$$;

create or replace function public.get_top_rated_approved_messes(p_offset integer default 0, p_limit integer default 5)
returns table (
  id uuid, name text, description text, location text, address_line text, city text, state text,
  food_type text, cover_image_url text, created_at timestamp with time zone, upi_id text,
  phone_number text, qr_code_url text, average_rating numeric, review_count bigint, total_count bigint
)
language sql
stable
set search_path = ''
as $$
  with rating_stats as (
    select s.mess_id, s.average_rating, s.review_count
    from private.mess_rating_stats(null) s
  )
  select
    m.id, m.name, m.description, m.location, m.address_line, m.city, m.state,
    m.food_type, m.cover_image_url, m.created_at, m.upi_id, m.phone_number, m.qr_code_url,
    rs.average_rating, coalesce(rs.review_count, 0)::bigint,
    count(*) over()::bigint
  from public.messes m
  left join rating_stats rs on rs.mess_id = m.id
  where m.status = 'approved'
  order by rs.average_rating desc nulls last, rs.review_count desc nulls last, m.created_at desc, m.id asc
  limit greatest(1, least(coalesce(p_limit, 5), 50))
  offset greatest(coalesce(p_offset, 0), 0);
$$;
