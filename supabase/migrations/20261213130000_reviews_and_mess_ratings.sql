-- Phase 19: student reviews, RLS and aggregate ratings for discovery.
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  mess_id uuid not null references public.messes(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  constraint reviews_one_per_student_mess unique (student_id, mess_id)
);

create index if not exists reviews_mess_rating_idx
  on public.reviews (mess_id, rating desc);

alter table public.reviews enable row level security;

drop policy if exists reviews_select_authenticated on public.reviews;
create policy reviews_select_authenticated
  on public.reviews for select to authenticated
  using (true);

drop policy if exists reviews_insert_eligible_student on public.reviews;
create policy reviews_insert_eligible_student
  on public.reviews for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
    )
    and exists (
      select 1
      from public.subscriptions s
      where s.student_id = (select auth.uid())
        and s.mess_id = reviews.mess_id
        and s.status in ('active', 'completed')
    )
  );

create or replace function public.get_mess_rating_summary(p_mess_ids uuid[])
returns table (mess_id uuid, average_rating numeric, review_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.mess_id, round(avg(r.rating)::numeric, 1), count(*)::bigint
  from public.reviews r
  where r.mess_id = any(coalesce(p_mess_ids, array[]::uuid[]))
  group by r.mess_id;
$$;

create or replace function public.get_top_rated_approved_messes(
  p_offset integer default 0,
  p_limit integer default 5
)
returns table (
  id uuid,
  name text,
  description text,
  location text,
  address_line text,
  city text,
  state text,
  food_type text,
  cover_image_url text,
  created_at timestamptz,
  upi_id text,
  phone_number text,
  qr_code_url text,
  average_rating numeric,
  review_count bigint,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with rating_stats as (
    select r.mess_id, round(avg(r.rating)::numeric, 1) as average_rating, count(*)::bigint as review_count
    from public.reviews r
    group by r.mess_id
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

revoke all on function public.get_mess_rating_summary(uuid[]) from public, anon;
revoke all on function public.get_top_rated_approved_messes(integer, integer) from public, anon;
grant execute on function public.get_mess_rating_summary(uuid[]) to authenticated;
grant execute on function public.get_top_rated_approved_messes(integer, integer) to authenticated;