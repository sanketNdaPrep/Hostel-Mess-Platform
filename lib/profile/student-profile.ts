/**
 * Pure helpers for the student profile page. No database or clock access here:
 * the page passes in rows it read with the student's own session.
 */

export type StatusTone = 'good' | 'wait' | 'bad' | 'neutral'

export interface StatusLabel {
  label: string
  tone: StatusTone
}

/** Subscription statuses the database allows. */
export function subscriptionStatusLabel(status: string | null | undefined): StatusLabel {
  switch (status) {
    case 'pending':
      return { label: 'Waiting for the owner to confirm', tone: 'wait' }
    case 'active':
      return { label: 'Active', tone: 'good' }
    case 'paused':
      return { label: 'Paused', tone: 'wait' }
    case 'ended':
      return { label: 'Ended', tone: 'neutral' }
    case 'rejected':
      return { label: 'Declined by the owner', tone: 'bad' }
    case 'cancelled':
      return { label: 'Cancelled by you', tone: 'neutral' }
    default:
      return { label: 'Status unknown', tone: 'neutral' }
  }
}

/** Dispute statuses the database allows. */
export function disputeStatusLabel(status: string | null | undefined): StatusLabel {
  switch (status) {
    case 'OPEN':
      return { label: 'Open', tone: 'wait' }
    case 'UNDER_REVIEW':
      return { label: 'Under review', tone: 'wait' }
    case 'RESOLVED':
      return { label: 'Resolved', tone: 'good' }
    case 'REJECTED':
      return { label: 'Closed without change', tone: 'neutral' }
    default:
      return { label: 'Status unknown', tone: 'neutral' }
  }
}

/** Disputes still waiting for an answer. */
export function isDisputeOpen(status: string | null | undefined): boolean {
  return status === 'OPEN' || status === 'UNDER_REVIEW'
}

/** The owner has confirmed the payment, so the plan counts as paid. Pending, declined and cancelled requests do not. */
export function isConfirmedStatus(status: string | null | undefined): boolean {
  return status === 'active' || status === 'paused' || status === 'ended'
}

/** A plan the student can use right now. */
export function isLiveStatus(status: string | null | undefined): boolean {
  return status === 'active' || status === 'paused'
}

interface PricedSubscription {
  status: string | null
  price_minor: number | null
  currency_code: string | null
}

export interface ConfirmedTotal {
  /** Total in paise (minor units), INR plans only. */
  totalMinor: number
  /** Plans the owner confirmed. */
  confirmedCount: number
  /** True when a confirmed plan used another currency and was left out of the total. */
  skippedOtherCurrency: boolean
}

/**
 * Total of the plans whose payment an owner has confirmed. The platform never handles money, so this is a record of
 * confirmed plan prices, not a bank balance. A missing price counts as zero; a non-INR plan is left out and flagged.
 */
export function totalConfirmedPayments(subscriptions: readonly PricedSubscription[]): ConfirmedTotal {
  let totalMinor = 0
  let confirmedCount = 0
  let skippedOtherCurrency = false
  for (const subscription of subscriptions) {
    if (!isConfirmedStatus(subscription.status)) continue
    confirmedCount += 1
    const currency = subscription.currency_code ?? 'INR'
    if (currency !== 'INR') {
      skippedOtherCurrency = true
      continue
    }
    totalMinor += subscription.price_minor ?? 0
  }
  return { totalMinor, confirmedCount, skippedOtherCurrency }
}

/** Number of different messes the student has a confirmed plan with. */
export function countMessesJoined(subscriptions: ReadonlyArray<{ status: string | null; mess_id: string }>): number {
  const ids = new Set<string>()
  for (const subscription of subscriptions) {
    if (isConfirmedStatus(subscription.status)) ids.add(subscription.mess_id)
  }
  return ids.size
}

/** "23 Dec 2026" for a UTC timestamp, shown in IST (the day the student actually lived). */
export function formatIstDate(timestamp: string): string {
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

/** "Member since Dec 2026". */
export function formatMemberSince(timestamp: string | null | undefined): string | null {
  if (!timestamp) return null
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date)
}

const MEAL_LABELS: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }

/** "Breakfast, Lunch" for a list of meal types, ignoring unknown values. */
export function mealTypesLabel(mealTypes: readonly string[] | null | undefined): string {
  const labels = (mealTypes ?? []).map((meal) => MEAL_LABELS[meal]).filter((label): label is string => Boolean(label))
  return labels.join(', ')
}
