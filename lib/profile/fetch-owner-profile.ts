import type { createClient } from '@/utils/supabase/server'
import type { Tables } from '@/types/database'
import { getMessTrust, type MessTrust } from '@/lib/discovery/trust'
import { isDisputeOpen } from '@/lib/profile/student-profile'
import {
  studentDisplayName,
  summarizeOwnerSubscriptions,
  type OwnerSubscriptionSummary,
} from '@/lib/profile/owner-profile'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

type MessRow = Pick<
  Tables<'messes'>,
  'id' | 'name' | 'address_line' | 'location' | 'city' | 'state' | 'status' | 'upi_id' | 'phone_number' | 'food_type'
>
type SubscriptionRow = Pick<
  Tables<'subscriptions'>,
  'id' | 'mess_id' | 'student_id' | 'plan_name' | 'status' | 'start_date' | 'price_minor' | 'currency_code'
>
type DisputeRow = Pick<
  Tables<'disputes'>,
  'id' | 'status' | 'reason' | 'created_at' | 'resolved_at' | 'ledger_event_id'
>
type DisputeEventRow = Pick<Tables<'meal_ledger_events'>, 'id' | 'subscription_id' | 'meal_date' | 'meal_type'>
type NameRow = Pick<Tables<'profiles'>, 'id' | 'full_name'>

const SUBSCRIPTION_LIMIT = 1000
const STUDENT_LIST_LIMIT = 100
const DISPUTE_FETCH_LIMIT = 50
const DISPUTES_SHOWN_PER_MESS = 10

export interface OwnerProfileStudent {
  subscriptionId: string
  name: string
  planName: string
  status: string
  startDate: string
  priceMinor: number | null
  currencyCode: string | null
}

export interface OwnerProfileDispute {
  id: string
  status: string
  reason: string
  createdAt: string
  resolvedAt: string | null
  studentName: string
  mealDate: string | null
  mealType: string | null
}

export interface OwnerProfileMess {
  id: string
  name: string
  address: string | null
  status: string | null
  foodType: string | null
  upiId: string | null
  phoneNumber: string | null
  ratingAverage: number | null
  reviewCount: number
  trust: MessTrust
  summary: OwnerSubscriptionSummary
  /** Students with a plan in use, newest first, at most STUDENT_LIST_LIMIT. */
  students: OwnerProfileStudent[]
  disputes: OwnerProfileDispute[]
  openDisputes: number
}

export interface OwnerProfileData {
  fullName: string | null
  email: string | null
  memberSince: string | null
  messes: OwnerProfileMess[]
  /** Plain-language notes about parts of the page that could not be loaded. */
  warnings: string[]
}

function addressOf(mess: MessRow): string | null {
  const parts = [mess.address_line ?? mess.location, mess.city, mess.state]
    .filter((part): part is string => Boolean(part && part.trim()))
  return parts.length > 0 ? parts.join(', ') : null
}

/**
 * Everything the owner profile page shows, read with the owner's own session so RLS decides what is visible
 * (an owner sees only their own messes, those messes' subscriptions, active and pending students' names and the
 * disputes on their meals). A failed mess read throws to the route's error boundary; smaller failures become warnings.
 */
export async function fetchOwnerProfile(
  supabase: ServerSupabaseClient,
  userId: string,
  email: string | null
): Promise<OwnerProfileData> {
  const warnings: string[] = []

  const [profileResult, messResult] = await Promise.all([
    supabase.from('profiles').select('full_name, created_at').eq('id', userId).maybeSingle(),
    supabase
      .from('messes')
      .select('id, name, address_line, location, city, state, status, upi_id, phone_number, food_type')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false }),
  ])
  if (messResult.error) throw new Error('Your messes could not be loaded.')
  if (profileResult.error) warnings.push('Your name and join date could not be loaded.')
  const messes = (messResult.data ?? []) as MessRow[]

  const base = {
    fullName: profileResult.data?.full_name ?? null,
    email,
    memberSince: profileResult.data?.created_at ?? null,
  }
  if (messes.length === 0) return { ...base, messes: [], warnings }

  const messIds = messes.map((mess) => mess.id)
  const [subscriptionResult, ratingResult, disputeResult] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('id, mess_id, student_id, plan_name, status, start_date, price_minor, currency_code')
      .in('mess_id', messIds)
      .order('created_at', { ascending: false })
      .limit(SUBSCRIPTION_LIMIT),
    supabase.rpc('get_mess_rating_summary', { p_mess_ids: messIds }),
    supabase
      .from('disputes')
      .select('id, status, reason, created_at, resolved_at, ledger_event_id')
      .order('created_at', { ascending: false })
      .limit(DISPUTE_FETCH_LIMIT),
  ])

  if (subscriptionResult.error) warnings.push('Your students and payments could not be loaded.')
  const subscriptions = (subscriptionResult.data ?? []) as SubscriptionRow[]
  if (subscriptions.length >= SUBSCRIPTION_LIMIT) {
    warnings.push('You have more than ' + SUBSCRIPTION_LIMIT + ' subscriptions, so the totals below cover the newest ' + SUBSCRIPTION_LIMIT + '.')
  }
  if (ratingResult.error) warnings.push('Ratings could not be loaded.')
  const ratingByMess = new Map(
    (ratingResult.data ?? []).map((row) => [row.mess_id, { average: Number(row.average_rating), count: Number(row.review_count) }])
  )

  // Which students are shown: the visible part of each mess's student list, plus students named in disputes.
  const liveByMess = new Map<string, SubscriptionRow[]>()
  for (const subscription of subscriptions) {
    if (subscription.status !== 'active' && subscription.status !== 'paused') continue
    const list = liveByMess.get(subscription.mess_id) ?? []
    list.push(subscription)
    liveByMess.set(subscription.mess_id, list)
  }
  const shownStudentSubscriptions = Array.from(liveByMess.values()).flatMap((list) => list.slice(0, STUDENT_LIST_LIMIT))

  // Disputes: find the meal each one is about, then the subscription (and so the mess and student) it belongs to.
  let disputeRows: DisputeRow[] = []
  let eventById = new Map<string, DisputeEventRow>()
  if (disputeResult.error) {
    warnings.push('Your disputes could not be loaded.')
  } else {
    disputeRows = (disputeResult.data ?? []) as DisputeRow[]
    const eventIds = disputeRows.map((row) => row.ledger_event_id)
    const eventResult = eventIds.length > 0
      ? await supabase.from('meal_ledger_events').select('id, subscription_id, meal_date, meal_type').in('id', eventIds)
      : { data: [] as DisputeEventRow[], error: null }
    if (eventResult.error) warnings.push('Some dispute details could not be loaded.')
    eventById = new Map(((eventResult.data ?? []) as DisputeEventRow[]).map((event) => [event.id, event]))
  }
  const subscriptionById = new Map(subscriptions.map((subscription) => [subscription.id, subscription]))

  const studentIdsToName = new Set<string>(shownStudentSubscriptions.map((subscription) => subscription.student_id))
  for (const row of disputeRows) {
    const event = eventById.get(row.ledger_event_id)
    const subscription = event ? subscriptionById.get(event.subscription_id) : undefined
    if (subscription) studentIdsToName.add(subscription.student_id)
  }
  const nameResult = studentIdsToName.size > 0
    ? await supabase.from('profiles').select('id, full_name').in('id', Array.from(studentIdsToName))
    : { data: [] as NameRow[], error: null }
  if (nameResult.error) warnings.push('Some student names could not be loaded.')
  const nameById = new Map(((nameResult.data ?? []) as NameRow[]).map((row) => [row.id, row.full_name]))

  const result: OwnerProfileMess[] = messes.map((mess) => {
    const messSubscriptions = subscriptions.filter((subscription) => subscription.mess_id === mess.id)
    const rating = ratingByMess.get(mess.id)
    const reviewCount = rating?.count ?? 0
    const ratingAverage = rating && reviewCount > 0 ? rating.average : null

    const students: OwnerProfileStudent[] = (liveByMess.get(mess.id) ?? []).slice(0, STUDENT_LIST_LIMIT).map((subscription) => ({
      subscriptionId: subscription.id,
      name: studentDisplayName(nameById.get(subscription.student_id), subscription.student_id),
      planName: subscription.plan_name,
      status: subscription.status ?? 'active',
      startDate: subscription.start_date,
      priceMinor: subscription.price_minor,
      currencyCode: subscription.currency_code,
    }))

    const disputes: OwnerProfileDispute[] = []
    for (const row of disputeRows) {
      const event = eventById.get(row.ledger_event_id)
      const subscription = event ? subscriptionById.get(event.subscription_id) : undefined
      if (!subscription || subscription.mess_id !== mess.id) continue
      disputes.push({
        id: row.id,
        status: row.status,
        reason: row.reason,
        createdAt: row.created_at,
        resolvedAt: row.resolved_at,
        studentName: studentDisplayName(nameById.get(subscription.student_id), subscription.student_id),
        mealDate: event?.meal_date ?? null,
        mealType: event?.meal_type ?? null,
      })
    }

    return {
      id: mess.id,
      name: mess.name,
      address: addressOf(mess),
      status: mess.status,
      foodType: mess.food_type,
      upiId: mess.upi_id,
      phoneNumber: mess.phone_number,
      ratingAverage,
      reviewCount,
      trust: getMessTrust({ reviewCount, averageRating: ratingAverage }),
      summary: summarizeOwnerSubscriptions(messSubscriptions),
      students,
      disputes: disputes.slice(0, DISPUTES_SHOWN_PER_MESS),
      openDisputes: disputes.filter((dispute) => isDisputeOpen(dispute.status)).length,
    }
  })

  return { ...base, messes: result, warnings }
}
