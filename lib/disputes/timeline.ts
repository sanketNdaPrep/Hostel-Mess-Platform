/**
 * Plain-words view of a dispute for the student's status page. Pure: the page passes in what the database returned.
 * A dispute is never edited; a reviewer's decision shows up as a new ledger event (`DISPUTE_ADJUSTMENT` credits the
 * meal back, `OWNER_MARKED_SERVED` confirms it was served), which is what `disputeOutcome` reads.
 */
import type { StatusTone } from '@/lib/profile/student-profile'

/** Who started the dispute. The student's own report is `raised_by` = the student; the automatic one is the owner's action. */
export type DisputeOrigin = 'student_report' | 'automatic'

export function disputeOrigin(raisedBy: string, studentId: string): DisputeOrigin {
  return raisedBy === studentId ? 'student_report' : 'automatic'
}

export function disputeOriginText(origin: DisputeOrigin): string {
  return origin === 'student_report'
    ? 'You reported this meal as not served.'
    : 'Opened automatically: the mess marked this meal served after you had paused it.'
}

export type DisputeOutcome =
  /** Still waiting for a reviewer. */
  | 'waiting'
  /** The meal was credited back to the student. */
  | 'credited'
  /** The reviewer confirmed the meal was served, so it stays counted. */
  | 'counted_served'
  /** Closed without a ledger change. */
  | 'closed'
  /** Resolved, but the deciding entry could not be read. */
  | 'resolved'

/** `resultEventTypes` are the event types written for THIS dispute after it was opened (DISPUTE_ADJUSTMENT, OWNER_MARKED_SERVED). */
export function disputeOutcome(status: string | null | undefined, resultEventTypes: readonly string[]): DisputeOutcome {
  if (status === 'OPEN' || status === 'UNDER_REVIEW') return 'waiting'
  if (status === 'REJECTED') return 'closed'
  if (status === 'RESOLVED') {
    if (resultEventTypes.includes('DISPUTE_ADJUSTMENT')) return 'credited'
    if (resultEventTypes.includes('OWNER_MARKED_SERVED')) return 'counted_served'
    return 'resolved'
  }
  return 'waiting'
}

export function disputeOutcomeText(outcome: DisputeOutcome): { title: string; detail: string; tone: StatusTone } {
  switch (outcome) {
    case 'credited':
      return {
        title: 'Decision: the meal is credited back to you',
        detail: 'A correction was added to your history, so this meal is not used up and your plan end date moves out by one meal.',
        tone: 'good',
      }
    case 'counted_served':
      return {
        title: 'Decision: the meal stays counted as served',
        detail: 'The reviewer confirmed it was served. It stays used in your plan. Your history shows the confirmation.',
        tone: 'neutral',
      }
    case 'closed':
      return { title: 'Closed without a change', detail: 'Nothing was changed on your plan.', tone: 'neutral' }
    case 'resolved':
      return { title: 'Resolved', detail: 'A reviewer decided this dispute. The details are in your history.', tone: 'good' }
    default:
      return {
        title: 'Waiting for a reviewer',
        detail: 'Nothing changes on your plan until the reviewer decides. Your history is never edited; a decision is added as a new entry.',
        tone: 'wait',
      }
  }
}

export type TimelineStepState = 'done' | 'current' | 'upcoming'
export type TimelineStep = { key: 'reported' | 'review' | 'decision'; label: string; state: TimelineStepState; at: string | null }

/** Three steps: reported, under review, decision. `at` is the time the step happened, when known. */
export function buildDisputeSteps(input: { status: string | null | undefined; createdAt: string; resolvedAt: string | null }): TimelineStep[] {
  const finished = input.status === 'RESOLVED' || input.status === 'REJECTED'
  return [
    { key: 'reported', label: 'Reported', state: 'done', at: input.createdAt },
    { key: 'review', label: 'Under review', state: finished ? 'done' : 'current', at: null },
    { key: 'decision', label: 'Decision', state: finished ? 'done' : 'upcoming', at: finished ? input.resolvedAt : null },
  ]
}

type SortableDispute = { status: string; createdAt: string }

/** Disputes still waiting come first (newest first), then the decided ones (newest first). */
export function sortDisputesForStudent<T extends SortableDispute>(disputes: readonly T[]): T[] {
  const waiting = (status: string) => status === 'OPEN' || status === 'UNDER_REVIEW'
  return [...disputes].sort((a, b) => {
    const aw = waiting(a.status)
    const bw = waiting(b.status)
    if (aw !== bw) return aw ? -1 : 1
    return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0
  })
}
