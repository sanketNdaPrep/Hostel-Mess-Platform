create index if not exists subscriptions_plan_id_idx
  on public.subscriptions(plan_id);
create index if not exists meal_ledger_events_related_event_id_idx
  on public.meal_ledger_events(related_event_id);
create index if not exists meal_ledger_events_dispute_id_idx
  on public.meal_ledger_events(dispute_id);
create index if not exists disputes_resolved_by_idx
  on public.disputes(resolved_by);