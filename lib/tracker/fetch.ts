import type { createClient } from '@/utils/supabase/server'
import { calculateTrackerSummary } from '@/lib/tracker/summary'
import {
  buildTrackerInput,
  type TrackerAwayRow,
  type TrackerRow,
  type TrackerSlotRow,
} from '@/lib/tracker/rows'
import type { TrackerInput, TrackerSummary } from '@/lib/tracker/types'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

const TRACKER_COLUMNS =
  'id, mess_id, mess_name, service_type, start_date, plan_unit, plan_quantity, skips_extend_plan, price_paid_minor, status'

export interface TrackerOverview {
  id: string
  messId: string | null
  messName: string
  serviceType: string
  input: TrackerInput
  summary: TrackerSummary
}

function toOverview(row: TrackerRow, slots: TrackerSlotRow[], away: TrackerAwayRow[], today: string): TrackerOverview | null {
  const input = buildTrackerInput(row, slots, away, today)
  if (!input) return null
  return {
    id: row.id,
    messId: row.mess_id,
    messName: row.mess_name,
    serviceType: row.service_type,
    input,
    summary: calculateTrackerSummary(input),
  }
}

/**
 * The student's active trackers with their numbers, newest first. Uses the caller's own session, so RLS
 * returns only their own rows. A failed read is reported as `error`, never as an empty list.
 */
export async function fetchActiveTrackers(
  supabase: ServerSupabaseClient,
  today: string,
): Promise<{ trackers: TrackerOverview[]; error: boolean }> {
  const { data: rows, error } = await supabase
    .from('personal_trackers')
    .select(TRACKER_COLUMNS)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(5)
  if (error) return { trackers: [], error: true }
  if (!rows || rows.length === 0) return { trackers: [], error: false }

  const ids = rows.map((row) => row.id)
  const [slotsResult, awayResult] = await Promise.all([
    supabase.from('personal_tracker_slots').select('tracker_id, weekday, meal_type').in('tracker_id', ids),
    supabase.from('personal_tracker_away').select('id, tracker_id, from_date, to_date, meal_type, reason').in('tracker_id', ids),
  ])
  // Numbers built from partial data would be wrong, so any failed side read fails the list.
  if (slotsResult.error || awayResult.error) return { trackers: [], error: true }

  const trackers: TrackerOverview[] = []
  for (const row of rows) {
    const overview = toOverview(row, slotsResult.data ?? [], awayResult.data ?? [], today)
    if (overview) trackers.push(overview)
  }
  return { trackers, error: false }
}

export type TrackerDetailResult =
  | { state: 'not-found' }
  | { state: 'error' }
  | { state: 'ok'; tracker: TrackerOverview; status: string; awayCount: number }

/** One tracker (any status) with its numbers. RLS makes someone else's tracker look the same as a missing one. */
export async function fetchTrackerDetail(
  supabase: ServerSupabaseClient,
  trackerId: string,
  today: string,
): Promise<TrackerDetailResult> {
  const { data: row, error } = await supabase.from('personal_trackers').select(TRACKER_COLUMNS).eq('id', trackerId).maybeSingle()
  if (error) return { state: 'error' }
  if (!row) return { state: 'not-found' }

  const [slotsResult, awayResult] = await Promise.all([
    supabase.from('personal_tracker_slots').select('tracker_id, weekday, meal_type').eq('tracker_id', trackerId),
    supabase
      .from('personal_tracker_away')
      .select('id, tracker_id, from_date, to_date, meal_type, reason')
      .eq('tracker_id', trackerId)
      .order('from_date', { ascending: true }),
  ])
  if (slotsResult.error || awayResult.error) return { state: 'error' }

  const overview = toOverview(row, slotsResult.data ?? [], awayResult.data ?? [], today)
  if (!overview) return { state: 'error' }
  return { state: 'ok', tracker: overview, status: row.status, awayCount: (awayResult.data ?? []).length }
}
