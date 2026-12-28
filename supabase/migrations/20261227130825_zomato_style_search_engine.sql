create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Lower-case, accent-free text; "non veg", "non-veg" and "non vegetarian" all become "nonveg".
create or replace function private.search_normalise(p_text text)
returns text language sql stable set search_path = '' as $$
  select regexp_replace(lower(extensions.unaccent(coalesce(p_text, ''))), 'non[\s-]*veg(etarian)?', 'nonveg', 'g');
$$;

-- Dish names out of a free-text menu ("Veg Thali, Egg Thali, Chicken Curry ..."). Sentences and meal words are skipped.
create or replace function private.extract_dishes(p_text text)
returns text[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct s.d), '{}')
  from (
    select btrim(regexp_replace(private.search_normalise(part), '\s*\([^)]*\)', '', 'g'), ' .') as d
    from regexp_split_to_table(coalesce(p_text, ''), '\s*(,|;|\n|\s&\s|\sand\s|\s\+\s)\s*') as part
  ) s
  where length(s.d) between 3 and 40
    and array_length(regexp_split_to_array(s.d, '\s+'), 1) <= 5
    and s.d !~ '[0-9₹]'
    and s.d <> all (array['lunch','dinner','breakfast','meal','meals','tiffin','food','mess','daily','tiffin service']);
$$;

-- Words that mean the same thing in a Ranchi mess search. The typed word is matched as a prefix, the others exactly.
create or replace function private.search_token_query(p_tok text)
returns tsquery language plpgsql stable set search_path = '' as $$
declare
  v_group text[];
  v_text text;
begin
  select g into v_group from (values
    (array['roti','rotis','chapati','chapatti','chapathi','phulka']),
    (array['tiffin','dabba','lunchbox']),
    (array['mess','bhojnalaya','bhojanalaya','bhojnalay','bhojanalay']),
    (array['thali','thaali','meals']),
    (array['ghar','home','homely','homemade','homestyle','gharelu','gharwala','gharwali']),
    (array['khana','food']),
    (array['veg','vegetarian']),
    (array['nonveg','chicken','mutton','egg','fish','meat']),
    (array['egg','eggs','anda']),
    (array['dal','daal','dhal']),
    (array['rice','chawal']),
    (array['sabzi','sabji','sabzee','sabzis','vegetables']),
    (array['paratha','parantha','parathe']),
    (array['biryani','biriyani','briyani']),
    (array['paneer','panir']),
    (array['chai','tea']),
    (array['jain'])
  ) as t(g) where p_tok = any(g) limit 1;

  v_text := '(' || p_tok || ':*';
  if v_group is not null then
    select v_text || coalesce(' | ' || string_agg(x, ' | '), '') into v_text from unnest(v_group) x where x <> p_tok and x ~ '^[a-z0-9]+$';
  end if;
  return to_tsquery('simple', v_text || ')');
end $$;

create table public.mess_search_index (
  mess_id uuid primary key references public.messes (id) on delete cascade,
  name text not null,
  area_label text,
  zone text,
  food_type text,
  diet_inferred boolean not null default false,
  dishes text[] not null default '{}',
  search_text text not null,
  doc tsvector not null,
  listed_rating numeric,
  listed_review_count integer,
  admin_managed boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.mess_search_index enable row level security;
revoke all on table public.mess_search_index from public, anon, authenticated;
grant select on table public.mess_search_index to authenticated;

-- Same visibility as the mess itself: a row is readable only if the signed-in person can read that mess.
create policy mess_search_index_select on public.mess_search_index
  for select to authenticated
  using (exists (select 1 from public.messes m where m.id = mess_search_index.mess_id));

create index mess_search_index_doc_idx on public.mess_search_index using gin (doc);
create index mess_search_index_text_trgm_idx on public.mess_search_index using gin (search_text extensions.gin_trgm_ops);
create index mess_search_index_name_trgm_idx on public.mess_search_index using gin (name extensions.gin_trgm_ops);

comment on table public.mess_search_index is
  'Search document per mess (name, area, dishes). Never holds phone numbers or payment details. Maintained by private.refresh_mess_search; rows are not written by API roles.';

create or replace function private.refresh_mess_search(p_mess_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  m public.messes%rowtype;
  d public.directory_listings%rowtype;
  v_menu text[];
  v_dishes text[];
  v_area_full text;
  v_area text;
  v_text text;
  v_food text;
  v_inferred boolean := false;
  v_probe text;
begin
  select * into m from public.messes where id = p_mess_id;
  if not found then return; end if;
  if m.directory_listing_id is not null then
    select * into d from public.directory_listings where id = m.directory_listing_id;
  end if;

  select coalesce(array_agg(distinct private.search_normalise(btrim(i))), '{}') into v_menu
    from public.mess_weekly_menu w cross join lateral unnest(w.menu_items) i
   where w.mess_id = p_mess_id and btrim(i) <> '';
  select coalesce(array_agg(distinct x), '{}') into v_dishes
    from unnest(v_menu || private.extract_dishes(d.menu_details)) x where x <> '';

  v_area_full := coalesce(nullif(btrim(d.area), ''), nullif(btrim(m.location), ''), nullif(btrim(m.city), ''));
  v_area := nullif(btrim(split_part(regexp_replace(coalesce(v_area_full, ''), '\s*\(.*$', ''), ' · ', 1)), '');
  v_text := private.search_normalise(concat_ws(' ', m.name, v_area_full, d.zone, array_to_string(v_dishes, ' '), d.food_details));

  -- The stored food type wins. Otherwise it is read from the listing text only where the text says it plainly.
  v_food := m.food_type;
  if v_food is null then
    v_probe := private.search_normalise(concat_ws(' ', m.name, d.food_details, d.menu_details, m.description));
    if v_probe ~ '(chicken|mutton|egg|fish|nonveg|meat)' then v_food := 'both'; v_inferred := true;
    elsif v_probe ~ '(pure veg|veg only|vegetarian|jain)' then v_food := 'veg'; v_inferred := true;
    end if;
  end if;

  insert into public.mess_search_index as s
    (mess_id, name, area_label, zone, food_type, diet_inferred, dishes, search_text, doc,
     listed_rating, listed_review_count, admin_managed, updated_at)
  values (
    p_mess_id, m.name, v_area, d.zone, v_food, v_inferred, v_dishes, v_text,
    setweight(to_tsvector('simple', private.search_normalise(m.name)), 'A')
      || setweight(to_tsvector('simple', private.search_normalise(concat_ws(' ', v_area_full, d.zone, d.address, m.address_line))), 'B')
      || setweight(to_tsvector('simple', array_to_string(v_dishes, ' ')), 'C')
      || setweight(to_tsvector('simple', private.search_normalise(concat_ws(' ', d.food_details, m.description))), 'D'),
    d.listed_rating, d.listed_review_count, m.admin_managed, now())
  on conflict (mess_id) do update set
    name = excluded.name, area_label = excluded.area_label, zone = excluded.zone, food_type = excluded.food_type,
    diet_inferred = excluded.diet_inferred, dishes = excluded.dishes, search_text = excluded.search_text, doc = excluded.doc,
    listed_rating = excluded.listed_rating, listed_review_count = excluded.listed_review_count,
    admin_managed = excluded.admin_managed, updated_at = excluded.updated_at;
end $$;

create or replace function private.trg_refresh_mess_search()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'messes' then
    perform private.refresh_mess_search(new.id);
  elsif tg_table_name = 'mess_weekly_menu' then
    perform private.refresh_mess_search(coalesce(new.mess_id, old.mess_id));
  elsif tg_table_name = 'directory_listings' then
    perform private.refresh_mess_search(m.id) from public.messes m where m.directory_listing_id = new.id;
  end if;
  return null;
end $$;

create trigger messes_refresh_search
  after insert or update of name, food_type, location, address_line, city, description, directory_listing_id, admin_managed
  on public.messes for each row execute function private.trg_refresh_mess_search();
create trigger mess_weekly_menu_refresh_search
  after insert or update or delete on public.mess_weekly_menu for each row execute function private.trg_refresh_mess_search();
create trigger directory_listings_refresh_search
  after update on public.directory_listings for each row execute function private.trg_refresh_mess_search();

revoke all on function private.search_normalise(text), private.extract_dishes(text), private.search_token_query(text),
  private.refresh_mess_search(uuid), private.trg_refresh_mess_search() from public, anon, authenticated;
-- The two pure text helpers are called by the invoker-rights search functions, so signed-in users need them.
grant execute on function private.search_normalise(text), private.search_token_query(text) to authenticated;

select private.refresh_mess_search(id) from public.messes;

-- Zomato-style search: every typed word must match as a prefix, a synonym or a near-spelling.
create or replace function public.search_messes(
  p_query text default null,
  p_food text default null,
  p_min_rating numeric default null,
  p_zone text default null,
  p_max_price_minor integer default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_km double precision default null,
  p_sort text default 'relevance',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  mess_id uuid, name text, area_label text, zone text, food_type text, diet_inferred boolean,
  cover_image_url text, listed_rating numeric, listed_review_count integer, location_precision text,
  admin_managed boolean, starting_price_minor integer, distance_km double precision,
  matched_dishes text[], score real, total_count bigint
)
language plpgsql stable set search_path = '' set pg_trgm.word_similarity_threshold = '0.5'
as $$
declare
  v_norm text := private.search_normalise(left(btrim(coalesce(p_query, '')), 100));
  v_toks text[];
  v_tsqs tsquery[] := '{}';
  v_all tsquery;
  v_tok text;
  v_q tsquery;
  v_sort text := coalesce(p_sort, 'relevance');
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501'; end if;
  if p_food is not null and p_food not in ('veg', 'non_veg', 'both') then raise exception 'INVALID_FOOD_FILTER' using errcode = '22023'; end if;
  if v_sort not in ('relevance', 'rating', 'reviews', 'distance', 'name') then raise exception 'INVALID_SORT' using errcode = '22023'; end if;
  if (p_lat is null) <> (p_lng is null) then raise exception 'LATITUDE_AND_LONGITUDE_TOGETHER' using errcode = '22023'; end if;
  if p_lat is not null and (p_lat not between -90 and 90 or p_lng not between -180 and 180) then raise exception 'INVALID_COORDINATES' using errcode = '22023'; end if;
  if p_radius_km is not null and (p_radius_km <= 0 or p_radius_km > 100) then raise exception 'INVALID_RADIUS' using errcode = '22023'; end if;
  if p_min_rating is not null and (p_min_rating < 0 or p_min_rating > 5) then raise exception 'INVALID_MIN_RATING' using errcode = '22023'; end if;
  if v_sort = 'distance' and p_lat is null then v_sort := 'relevance'; end if;

  v_toks := array(
    select t from regexp_split_to_table(v_norm, '[^a-z0-9]+') t
     where length(t) >= 1
       and t <> all (array['ka','ki','ke','ko','me','se','and','the','in','near','for','of','a','an','to','at','on','best','good'])
     limit 8);
  foreach v_tok in array v_toks loop
    v_q := private.search_token_query(v_tok);
    v_tsqs := v_tsqs || v_q;
    v_all := case when v_all is null then v_q else v_all && v_q end;
  end loop;

  return query
  with scored as (
    select s.mess_id, s.name, s.area_label, s.zone, s.food_type, s.diet_inferred, m.cover_image_url,
           s.listed_rating, s.listed_review_count, m.location_precision, s.admin_managed,
           pl.price as starting_price_minor,
           case when p_lat is not null and m.latitude is not null then
             (6371 * 2 * asin(sqrt(least(1, power(sin(radians(m.latitude - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians(m.latitude)) * power(sin(radians(m.longitude - p_lng) / 2), 2)))))::double precision
           end as dist,
           s.dishes,
           (3.0 * case when v_all is null then 0 else ts_rank_cd(s.doc, v_all, 32) end
            + 2.0 * case when v_norm = '' then 0 else extensions.word_similarity(v_norm, private.search_normalise(s.name)) end
            + case when v_norm <> '' and private.search_normalise(s.name) like v_norm || '%' then 1.5 else 0 end
            + 0.6 * coalesce(s.listed_rating, 3.5) / 5.0
            + 0.4 * ln(1 + coalesce(s.listed_review_count, 0)) / ln(1 + 3000)
           )::real as base_score
      from public.mess_search_index s
      join public.messes m on m.id = s.mess_id and m.status = 'approved'
      left join lateral (
        select min(p.price_minor)::integer as price from public.mess_plans p
         where p.mess_id = s.mess_id and p.is_active and p.currency_code = 'INR'
      ) pl on true
     where not exists (
             select 1 from unnest(v_toks, v_tsqs) as t(tok, tsq)
              where not (s.doc @@ t.tsq or (length(t.tok) >= 4 and t.tok operator(extensions.<%) s.search_text)))
       and (p_food is null
            or (p_food = 'veg' and s.food_type = 'veg')
            or (p_food = 'non_veg' and s.food_type in ('non_veg', 'both'))
            or (p_food = 'both' and s.food_type = 'both'))
       and (p_min_rating is null or coalesce(s.listed_rating, 0) >= p_min_rating)
       and (p_zone is null or s.zone = p_zone)
       and (p_max_price_minor is null or pl.price <= p_max_price_minor)
  ), ranked as (
    select sc.*,
           (sc.base_score + case when sc.dist is null then 0 else (1.0 / (1 + sc.dist))::real end) as final_score,
           count(*) over () as total
      from scored sc
     where p_radius_km is null or p_lat is null or (sc.dist is not null and sc.dist <= p_radius_km)
  ), page as (
    select r.* from ranked r
     order by (case v_sort
                 when 'relevance' then r.final_score::double precision
                 when 'rating' then coalesce(r.listed_rating, 0)::double precision * 1000 + ln(1 + coalesce(r.listed_review_count, 0))
                 when 'reviews' then coalesce(r.listed_review_count, 0)::double precision
                 when 'distance' then -coalesce(r.dist, 1e9)
                 else 0 end) desc,
              r.name asc
     limit v_limit offset v_offset
  )
  select pg.mess_id, pg.name, pg.area_label, pg.zone, pg.food_type, pg.diet_inferred, pg.cover_image_url,
         pg.listed_rating, pg.listed_review_count, pg.location_precision, pg.admin_managed, pg.starting_price_minor,
         pg.dist,
         array(select d from unnest(pg.dishes) d
                where exists (select 1 from unnest(v_toks) t where d like '%' || t || '%' or (length(t) >= 4 and extensions.word_similarity(t, d) >= 0.5))
                limit 3),
         pg.final_score, pg.total
    from page pg;
end $$;

-- Typing suggestions in three groups (messes, dishes, areas). An empty query returns popular choices.
create or replace function public.search_suggestions(p_query text default null, p_limit integer default 5)
returns table (kind text, label text, sub text, mess_id uuid, score real)
language plpgsql stable set search_path = '' set pg_trgm.word_similarity_threshold = '0.5'
as $$
declare
  v_q text := private.search_normalise(left(btrim(coalesce(p_query, '')), 60));
  v_limit integer := least(greatest(coalesce(p_limit, 5), 1), 10);
begin
  if (select auth.uid()) is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501'; end if;

  return query
  (select 'mess'::text, s.name, s.area_label, s.mess_id,
          (case when v_q = '' then coalesce(s.listed_rating, 3.5) / 5.0
                when private.search_normalise(s.name) like v_q || '%' then 2.0
                else extensions.word_similarity(v_q, private.search_normalise(s.name)) end)::real
     from public.mess_search_index s
     join public.messes m on m.id = s.mess_id and m.status = 'approved'
    where v_q = ''
       or private.search_normalise(s.name) like v_q || '%'
       or private.search_normalise(s.name) like '% ' || v_q || '%'
       or (length(v_q) >= 4 and v_q operator(extensions.<%) private.search_normalise(s.name))
    order by 5 desc, coalesce(s.listed_review_count, 0) desc, s.name
    limit v_limit)
  union all
  (select 'dish'::text, initcap(x.dish), x.n || (case when x.n = 1 then ' place' else ' places' end), null::uuid,
          (case when x.dish like v_q || '%' then 2.0 when v_q = '' then 0 else 1.0 end + ln(1 + x.n) / 10)::real
     from (select dd as dish, count(distinct s.mess_id) as n
             from public.mess_search_index s
             join public.messes m on m.id = s.mess_id and m.status = 'approved'
             cross join lateral unnest(s.dishes) dd
            group by dd) x
    where v_q = ''
       or x.dish like v_q || '%'
       or x.dish like '% ' || v_q || '%'
       or (length(v_q) >= 4 and v_q operator(extensions.<%) x.dish)
    order by 5 desc, x.dish
    limit v_limit)
  union all
  (select 'area'::text, a.label, a.n || (case when a.n = 1 then ' place' else ' places' end), null::uuid,
          (case when private.search_normalise(a.label) like v_q || '%' then 2.0 when v_q = '' then 0 else 1.0 end + ln(1 + a.n) / 10)::real
     from (select lbl as label, count(distinct s.mess_id) as n
             from public.mess_search_index s
             join public.messes m on m.id = s.mess_id and m.status = 'approved'
             cross join lateral (values (s.area_label), (s.zone)) v(lbl)
            where lbl is not null
            group by lbl) a
    where v_q = ''
       or private.search_normalise(a.label) like v_q || '%'
       or private.search_normalise(a.label) like '% ' || v_q || '%'
       or (length(v_q) >= 4 and v_q operator(extensions.<%) private.search_normalise(a.label))
    order by 5 desc, a.label
    limit v_limit);
end $$;

revoke all on function public.search_messes(text, text, numeric, text, integer, double precision, double precision, double precision, text, integer, integer) from public, anon;
grant execute on function public.search_messes(text, text, numeric, text, integer, double precision, double precision, double precision, text, integer, integer) to authenticated;
revoke all on function public.search_suggestions(text, integer) from public, anon;
grant execute on function public.search_suggestions(text, integer) to authenticated;
