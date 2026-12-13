create or replace function public.get_due_meal_reminder_recipients(
  p_meal_date date, p_current_time time, p_window_minutes integer default 10
)
returns table (
  ledger_event_id uuid, student_id uuid, meal_type text, cutoff_time time,
  push_subscription_id uuid, endpoint text, p256dh text, auth_key text, mess_name text
)
language sql stable security definer set search_path = ''
as $$
  select scheduled.id, s.student_id, scheduled.meal_type, setting.cutoff_time,
         push.id, push.endpoint, push.p256dh, push.auth, m.name
  from public.meal_ledger_events scheduled
  join public.subscriptions s on s.id = scheduled.subscription_id
  join public.mess_meal_settings setting on setting.mess_id = s.mess_id and setting.meal_type = scheduled.meal_type
  join public.messes m on m.id = s.mess_id
  join public.push_subscriptions push on push.student_id = s.student_id
  left join lateral (
    select child.event_type from public.meal_ledger_events child
    where child.related_event_id = scheduled.id order by child.event_no desc limit 1
  ) latest on true
  where scheduled.event_type = 'SCHEDULED'
    and scheduled.meal_date = case
      when setting.cutoff_time < time '02:00' then p_meal_date + 1
      else p_meal_date
    end
    and s.status = 'active'
    and setting.is_available = true
    and setting.cutoff_time is not null
    and (setting.cutoff_time - interval '2 hours') <= p_current_time
    and (setting.cutoff_time - interval '2 hours') > p_current_time - make_interval(mins => greatest(1, least(coalesce(p_window_minutes, 10), 30)))
    and coalesce(latest.event_type, 'SCHEDULED') in ('SCHEDULED', 'STUDENT_UNPAUSED')
    and (push.expiration_time is null or push.expiration_time > now());
$$;