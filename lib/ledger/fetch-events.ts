import type { createClient } from '@/utils/supabase/server'
import type { Tables } from '@/types/database'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

export type LedgerEventRow = Pick<
  Tables<'meal_ledger_events'>,
  'event_no' | 'id' | 'subscription_id' | 'meal_date' | 'meal_type' |
  'event_type' | 'related_event_id' | 'created_at'
>

/**
 * Reads the whole append-only event history of one subscription with the caller's own session (RLS decides access).
 * If the history cannot be read completely it reports an error instead of a partial list, because an incomplete
 * ledger must never be shown as a valid balance or end-date projection.
 */
export async function fetchLedgerEvents(
  supabase: ServerSupabaseClient,
  subscriptionId: string
): Promise<{ events: LedgerEventRow[]; error: boolean }> {
  const allEvents: LedgerEventRow[] = []
  const pageSize = 1000
  const maximumRows = 20000

  for (let offset = 0; offset < maximumRows; offset += pageSize) {
    const { data, error } = await supabase
      .from('meal_ledger_events')
      .select('event_no, id, subscription_id, meal_date, meal_type, event_type, related_event_id, created_at')
      .eq('subscription_id', subscriptionId)
      .order('event_no', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) return { events: [], error: true }

    const batch = (data ?? []) as LedgerEventRow[]
    allEvents.push(...batch)
    if (batch.length < pageSize) return { events: allEvents, error: false }
  }

  return { events: [], error: true }
}
