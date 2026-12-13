create or replace function public.get_meal_reminder_vapid_private_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = 'meal_reminder_vapid_private_key_v2'
  limit 1;
$$;

revoke all on function public.get_meal_reminder_vapid_private_key() from public, anon, authenticated;
grant execute on function public.get_meal_reminder_vapid_private_key() to service_role;