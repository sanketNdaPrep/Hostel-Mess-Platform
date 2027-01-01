import { disputeOrigin, disputeOutcome, sortDisputesForStudent, type DisputeOrigin, type DisputeOutcome } from '@/lib/disputes/timeline'
import type { createClient } from '@/utils/supabase/server'

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Enough for any student; the newest come first. */
export const DISPUTE_PAGE_LIMIT = 50

export type StudentDispute = {
  id: string
  status: string
  reason: string
  createdAt: string
  resolvedAt: string | null
  origin: DisputeOrigin
  outcome: DisputeOutcome
  messName: string | null
  mealDate: string | null
  mealType: string | null
}

export type StudentDisputesResult = {
  disputes: StudentDispute[]
  /** The dispute list itself could not be read: show an error, never an empty list. */
  error: boolean
  /** Side reads (meal, mess name, decision) that failed; the page shows what it has and says so. */
  warnings: string[]
}

type DisputeRow = { id: string; status: string; reason: string; created_at: string; resolved_at: string | null; raised_by: string; ledger_event_id: string }
type MealEventRow = { id: string; subscription_id: string; meal_date: string; meal_type: string }
type ResultEventRow = { dispute_id: string | null; event_type: string }
type SubscriptionRow = { id: string; mess_id: string }
type MessRow = { id: string; name: string }

/**
 * The student's own disputes with the meal, the mess and the decision, read with the student's own session
 * (RLS shows only disputes about their meals). Nothing here writes anything.
 */
export async function fetchStudentDisputes(supabase: Supabase, studentId: string): Promise<StudentDisputesResult> {
  const disputeResult = await supabase
    .from('disputes')
    .select('id, status, reason, created_at, resolved_at, raised_by, ledger_event_id')
    .order('created_at', { ascending: false })
    .limit(DISPUTE_PAGE_LIMIT)
  if (disputeResult.error) return { disputes: [], error: true, warnings: [] }

  const rows = (disputeResult.data ?? []) as DisputeRow[]
  if (rows.length === 0) return { disputes: [], error: false, warnings: [] }

  const warnings: string[] = []
  const disputeIds = rows.map((row) => row.id)
  const eventIds = Array.from(new Set(rows.map((row) => row.ledger_event_id)))

  const [mealResult, resultEvents] = await Promise.all([
    supabase.from('meal_ledger_events').select('id, subscription_id, meal_date, meal_type').in('id', eventIds),
    supabase
      .from('meal_ledger_events')
      .select('dispute_id, event_type')
      .in('dispute_id', disputeIds)
      .in('event_type', ['DISPUTE_ADJUSTMENT', 'OWNER_MARKED_SERVED']),
  ])
  if (mealResult.error) warnings.push('Some meal details could not be loaded.')
  if (resultEvents.error) warnings.push('Some decisions could not be loaded, so they may show as simply resolved.')

  const mealById = new Map(((mealResult.data ?? []) as MealEventRow[]).map((event) => [event.id, event]))
  const resultTypesByDispute = new Map<string, string[]>()
  for (const event of (resultEvents.data ?? []) as ResultEventRow[]) {
    if (!event.dispute_id) continue
    const list = resultTypesByDispute.get(event.dispute_id) ?? []
    list.push(event.event_type)
    resultTypesByDispute.set(event.dispute_id, list)
  }

  const subscriptionIds = Array.from(new Set(Array.from(mealById.values()).map((event) => event.subscription_id)))
  let messNameBySubscription = new Map<string, string>()
  if (subscriptionIds.length > 0) {
    const subscriptionResult = await supabase.from('subscriptions').select('id, mess_id').in('id', subscriptionIds)
    if (subscriptionResult.error) {
      warnings.push('Some mess names could not be loaded.')
    } else {
      const subscriptions = (subscriptionResult.data ?? []) as SubscriptionRow[]
      const messIds = Array.from(new Set(subscriptions.map((subscription) => subscription.mess_id)))
      const messResult = messIds.length > 0
        ? await supabase.from('messes').select('id, name').in('id', messIds)
        : { data: [] as MessRow[], error: null }
      if (messResult.error) {
        warnings.push('Some mess names could not be loaded.')
      } else {
        const nameByMess = new Map(((messResult.data ?? []) as MessRow[]).map((mess) => [mess.id, mess.name]))
        messNameBySubscription = new Map(
          subscriptions.flatMap((subscription) => {
            const name = nameByMess.get(subscription.mess_id)
            return name ? [[subscription.id, name] as [string, string]] : []
          }),
        )
      }
    }
  }

  const disputes: StudentDispute[] = rows.map((row) => {
    const meal = mealById.get(row.ledger_event_id)
    return {
      id: row.id,
      status: row.status,
      reason: row.reason,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      origin: disputeOrigin(row.raised_by, studentId),
      outcome: disputeOutcome(row.status, resultTypesByDispute.get(row.id) ?? []),
      messName: meal ? messNameBySubscription.get(meal.subscription_id) ?? null : null,
      mealDate: meal?.meal_date ?? null,
      mealType: meal?.meal_type ?? null,
    }
  })

  return { disputes: sortDisputesForStudent(disputes), error: false, warnings: Array.from(new Set(warnings)) }
}
