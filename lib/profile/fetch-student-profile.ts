import type { createClient } from '@/utils/supabase/server'
import type { Tables } from '@/types/database'
import { fetchLedgerEvents } from '@/lib/ledger/fetch-events'
import { calculateSubscriptionLedgerSummary, type SubscriptionLedgerSummary } from '@/lib/ledger/subscription'
import { countMessesJoined, isDisputeOpen, isLiveStatus, totalConfirmedPayments } from '@/lib/profile/student-profile'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

type SubscriptionRow = Pick<
  Tables<'subscriptions'>,
  'id' | 'mess_id' | 'plan_name' | 'status' | 'start_date' | 'entitled_meals' | 'meal_types' |
  'price_minor' | 'currency_code' | 'rejection_reason' | 'created_at'
>
type MessRow = Pick<Tables<'messes'>, 'id' | 'name' | 'city' | 'state'>
type SettingRow = Pick<Tables<'mess_meal_settings'>, 'mess_id' | 'meal_type' | 'available_days' | 'is_available'>
type DisputeRow = Pick<
  Tables<'disputes'>,
  'id' | 'status' | 'reason' | 'created_at' | 'resolved_at' | 'resolution_notes' | 'ledger_event_id'
>
type DisputeEventRow = Pick<Tables<'meal_ledger_events'>, 'id' | 'subscription_id' | 'meal_date' | 'meal_type'>

const SUBSCRIPTION_LIMIT = 50
const DISPUTE_LIMIT = 20

export interface ProfilePlan {
  id: string
  messId: string
  messName: string
  messPlace: string | null
  planName: string
  status: string
  mealTypes: string[]
  startDate: string
  entitledMeals: number | null
  priceMinor: number | null
  currencyCode: string | null
  /** Null when the ledger could not be read completely; the page then shows a notice, never a made-up number. */
  summary: SubscriptionLedgerSummary | null
}

export interface ProfilePayment {
  id: string
  messName: string
  planName: string
  status: string
  priceMinor: number | null
  currencyCode: string | null
  requestedAt: string
  rejectionReason: string | null
}

export interface ProfileDispute {
  id: string
  status: string
  reason: string
  createdAt: string
  resolvedAt: string | null
  resolutionNotes: string | null
  messName: string
  mealDate: string | null
  mealType: string | null
}

export interface StudentProfileData {
  fullName: string | null
  email: string | null
  memberSince: string | null
  messesJoined: number
  confirmedTotalMinor: number
  confirmedCount: number
  confirmedSkippedOtherCurrency: boolean
  mealsLeft: number | null
  openDisputes: number
  plans: ProfilePlan[]
  payments: ProfilePayment[]
  disputes: ProfileDispute[]
  /** Plain-language notes about parts of the page that could not be loaded. */
  warnings: string[]
}

function placeOf(mess: MessRow | undefined): string | null {
  const parts = [mess?.city, mess?.state].filter((part): part is string => Boolean(part && part.trim()))
  return parts.length > 0 ? parts.join(', ') : null
}

/**
 * Everything the student profile page shows, read with the student's own session so RLS decides what is visible.
 * A failed subscription read throws (the route's error boundary shows a retry). A failed side read (messes, ledger,
 * disputes) becomes a warning and the affected part is left out, never guessed.
 */
export async function fetchStudentProfile(
  supabase: ServerSupabaseClient,
  userId: string,
  email: string | null,
  asOfDate: string
): Promise<StudentProfileData> {
  const warnings: string[] = []

  const [profileResult, subscriptionResult, disputeResult] = await Promise.all([
    supabase.from('profiles').select('full_name, created_at').eq('id', userId).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('id, mess_id, plan_name, status, start_date, entitled_meals, meal_types, price_minor, currency_code, rejection_reason, created_at')
      .eq('student_id', userId)
      .order('created_at', { ascending: false })
      .limit(SUBSCRIPTION_LIMIT),
    supabase
      .from('disputes')
      .select('id, status, reason, created_at, resolved_at, resolution_notes, ledger_event_id')
      .order('created_at', { ascending: false })
      .limit(DISPUTE_LIMIT),
  ])

  if (subscriptionResult.error) throw new Error('Subscriptions could not be loaded.')
  const subscriptions = (subscriptionResult.data ?? []) as SubscriptionRow[]
  if (profileResult.error) warnings.push('Your name and join date could not be loaded.')

  // Mess names and meal settings for every mess the student has dealt with.
  const messIds = Array.from(new Set(subscriptions.map((subscription) => subscription.mess_id)))
  const liveMessIds = Array.from(
    new Set(subscriptions.filter((subscription) => isLiveStatus(subscription.status)).map((subscription) => subscription.mess_id))
  )
  const [messResult, settingResult] = await Promise.all([
    messIds.length > 0
      ? supabase.from('messes').select('id, name, city, state').in('id', messIds)
      : Promise.resolve({ data: [] as MessRow[], error: null }),
    liveMessIds.length > 0
      ? supabase.from('mess_meal_settings').select('mess_id, meal_type, available_days, is_available').in('mess_id', liveMessIds)
      : Promise.resolve({ data: [] as SettingRow[], error: null }),
  ])
  if (messResult.error) warnings.push('Some mess names could not be loaded.')
  const messById = new Map(((messResult.data ?? []) as MessRow[]).map((mess) => [mess.id, mess]))
  const settings = (settingResult.data ?? []) as SettingRow[]
  let ledgerFailed = Boolean(settingResult.error)

  // Plans in use right now, each with its own ledger summary (the same helper the dashboard uses).
  const livePlans = subscriptions.filter((subscription) => isLiveStatus(subscription.status))
  const plans: ProfilePlan[] = await Promise.all(
    livePlans.map(async (subscription) => {
      const mess = messById.get(subscription.mess_id)
      const ledger = await fetchLedgerEvents(supabase, subscription.id)
      let summary: SubscriptionLedgerSummary | null = null
      if (ledger.error || settingResult.error) {
        ledgerFailed = true
      } else {
        summary = calculateSubscriptionLedgerSummary({
          subscription,
          events: ledger.events,
          settings: settings.filter((setting) => setting.mess_id === subscription.mess_id),
          asOfDate,
        })
      }
      return {
        id: subscription.id,
        messId: subscription.mess_id,
        messName: mess?.name ?? 'Mess',
        messPlace: placeOf(mess),
        planName: subscription.plan_name,
        status: subscription.status ?? 'active',
        mealTypes: subscription.meal_types ?? [],
        startDate: subscription.start_date,
        entitledMeals: subscription.entitled_meals,
        priceMinor: subscription.price_minor,
        currencyCode: subscription.currency_code,
        summary,
      }
    })
  )
  if (ledgerFailed) warnings.push('Some meal counts and end dates could not be calculated right now.')

  const payments: ProfilePayment[] = subscriptions.map((subscription) => ({
    id: subscription.id,
    messName: messById.get(subscription.mess_id)?.name ?? 'Mess',
    planName: subscription.plan_name,
    status: subscription.status ?? 'unknown',
    priceMinor: subscription.price_minor,
    currencyCode: subscription.currency_code,
    requestedAt: subscription.created_at,
    rejectionReason: subscription.rejection_reason,
  }))

  // Disputes about this student's meals: find the meal each one is about, then the mess it belongs to.
  let disputes: ProfileDispute[] = []
  if (disputeResult.error) {
    warnings.push('Your disputes could not be loaded.')
  } else {
    const rows = (disputeResult.data ?? []) as DisputeRow[]
    const eventIds = rows.map((row) => row.ledger_event_id)
    const eventResult = eventIds.length > 0
      ? await supabase.from('meal_ledger_events').select('id, subscription_id, meal_date, meal_type').in('id', eventIds)
      : { data: [] as DisputeEventRow[], error: null }
    if (eventResult.error) warnings.push('Some dispute details could not be loaded.')
    const eventById = new Map(((eventResult.data ?? []) as DisputeEventRow[]).map((event) => [event.id, event]))
    const subscriptionById = new Map(subscriptions.map((subscription) => [subscription.id, subscription]))
    disputes = rows.map((row) => {
      const event = eventById.get(row.ledger_event_id)
      const subscription = event ? subscriptionById.get(event.subscription_id) : undefined
      return {
        id: row.id,
        status: row.status,
        reason: row.reason,
        createdAt: row.created_at,
        resolvedAt: row.resolved_at,
        resolutionNotes: row.resolution_notes,
        messName: subscription ? messById.get(subscription.mess_id)?.name ?? 'Mess' : 'Mess',
        mealDate: event?.meal_date ?? null,
        mealType: event?.meal_type ?? null,
      }
    })
  }

  const confirmed = totalConfirmedPayments(subscriptions)
  const summaries = plans.map((plan) => plan.summary)
  const mealsLeft = plans.length > 0 && summaries.every((summary) => summary !== null && summary.remainingMeals !== null)
    ? summaries.reduce((sum, summary) => sum + (summary?.remainingMeals ?? 0), 0)
    : null

  return {
    fullName: profileResult.data?.full_name ?? null,
    email,
    memberSince: profileResult.data?.created_at ?? null,
    messesJoined: countMessesJoined(subscriptions),
    confirmedTotalMinor: confirmed.totalMinor,
    confirmedCount: confirmed.confirmedCount,
    confirmedSkippedOtherCurrency: confirmed.skippedOtherCurrency,
    mealsLeft,
    openDisputes: disputes.filter((dispute) => isDisputeOpen(dispute.status)).length,
    plans,
    payments,
    disputes,
    warnings,
  }
}
