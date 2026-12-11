begin;

alter table public.profiles
  add column if not exists updated_at timestamptz not null default now();

revoke all on table
  public.mess_plans,
  public.mess_meal_settings,
  public.meal_ledger_events,
  public.disputes
from public, anon, authenticated, service_role;

grant select on public.mess_plans, public.mess_meal_settings to anon, authenticated;
grant insert on public.mess_plans, public.mess_meal_settings to authenticated;
grant update (name, description, billing_mode, entitled_meals, meal_types, price_minor, currency_code, is_active)
  on public.mess_plans to authenticated;
grant update (cutoff_time, service_start_time, service_end_time, available_days, is_available)
  on public.mess_meal_settings to authenticated;

grant select on public.meal_ledger_events, public.disputes to authenticated;
grant insert on public.disputes to authenticated;

grant select, insert on public.meal_ledger_events to service_role;
grant select, insert, update on public.disputes to service_role;

revoke update, delete, truncate on public.meal_ledger_events
  from public, anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

commit;