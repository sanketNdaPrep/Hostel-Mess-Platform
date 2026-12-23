import { isConfirmedStatus, isLiveStatus, type StatusLabel } from '@/lib/profile/student-profile'

/**
 * Pure helpers for the owner profile page. The page passes in rows it read with the owner's own session;
 * nothing here touches the database or the clock.
 */

/** Listing status of a mess in plain words. */
export function messStatusLabel(status: string | null | undefined): StatusLabel {
  switch (status) {
    case 'approved':
      return { label: 'Live for students', tone: 'good' }
    case 'pending':
      return { label: 'Setting up', tone: 'wait' }
    case 'suspended':
      return { label: 'Hidden: ratings too low', tone: 'bad' }
    case 'banned':
      return { label: 'Banned', tone: 'bad' }
    default:
      return { label: 'Status unknown', tone: 'neutral' }
  }
}

/** Name shown for a student; falls back to the same short id form the owner dashboard uses. */
export function studentDisplayName(name: string | null | undefined, studentId: string): string {
  const cleaned = (name ?? '').trim().replace(/\s+/g, ' ')
  return cleaned || 'Student · ' + studentId.slice(-6).toUpperCase()
}

export interface OwnerSubscriptionInput {
  status: string | null
  plan_name: string
  price_minor: number | null
  currency_code: string | null
}

export interface PlanBreakdown {
  planName: string
  students: number
  /** Total of these students' plan prices in paise (INR only). */
  totalMinor: number
}

export interface OwnerSubscriptionSummary {
  /** Students with a plan in use (active or paused). */
  currentStudents: number
  pendingCount: number
  pendingTotalMinor: number
  confirmedCount: number
  confirmedTotalMinor: number
  /** True when a plan in another currency was left out of a total. */
  skippedOtherCurrency: boolean
  /** Current students grouped by plan, biggest group first. */
  plans: PlanBreakdown[]
}

function inrMinor(subscription: OwnerSubscriptionInput): number | null {
  if ((subscription.currency_code ?? 'INR') !== 'INR') return null
  return subscription.price_minor ?? 0
}

/**
 * Counts and totals for one mess. "Confirmed" means the owner confirmed the payment (active, paused or ended);
 * it is a record of plan prices, not a bank balance, because the platform never handles money.
 */
export function summarizeOwnerSubscriptions(subscriptions: readonly OwnerSubscriptionInput[]): OwnerSubscriptionSummary {
  let currentStudents = 0
  let pendingCount = 0
  let pendingTotalMinor = 0
  let confirmedCount = 0
  let confirmedTotalMinor = 0
  let skippedOtherCurrency = false
  const byPlan = new Map<string, PlanBreakdown>()

  for (const subscription of subscriptions) {
    const amount = inrMinor(subscription)
    if (subscription.status === 'pending') {
      pendingCount += 1
      if (amount === null) skippedOtherCurrency = true
      else pendingTotalMinor += amount
    }
    if (isConfirmedStatus(subscription.status)) {
      confirmedCount += 1
      if (amount === null) skippedOtherCurrency = true
      else confirmedTotalMinor += amount
    }
    if (isLiveStatus(subscription.status)) {
      currentStudents += 1
      const entry = byPlan.get(subscription.plan_name) ?? { planName: subscription.plan_name, students: 0, totalMinor: 0 }
      entry.students += 1
      entry.totalMinor += amount ?? 0
      byPlan.set(subscription.plan_name, entry)
    }
  }

  const plans = Array.from(byPlan.values()).sort((a, b) => b.students - a.students || a.planName.localeCompare(b.planName))
  return { currentStudents, pendingCount, pendingTotalMinor, confirmedCount, confirmedTotalMinor, skippedOtherCurrency, plans }
}

/** "4.3 from 12 reviews", or null when nobody has reviewed yet. */
export function ratingText(average: number | null, count: number): string | null {
  if (average === null || count <= 0) return null
  return average.toFixed(1) + ' from ' + count + (count === 1 ? ' review' : ' reviews')
}
