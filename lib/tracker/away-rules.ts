import { addDays, daysBetween, isValidIsoDate } from '@/lib/tracker/dates'
import type { MealType } from '@/lib/tracker/types'

/**
 * These rules mirror the database trigger on personal_tracker_away so a mistake is caught on screen
 * first. The database stays the final guard: never rely on this file alone.
 */
export const AWAY_REASON_MIN_LENGTH = 3
export const AWAY_REASON_MAX_LENGTH = 200
export const AWAY_MAX_RANGE_DAYS = 365
export const AWAY_MAX_DAYS_AHEAD = 400
export const AWAY_MAX_ENTRIES_PER_TRACKER = 200
export const MAX_ACTIVE_TRACKERS = 5

export interface AwayDraft {
  fromDate: string
  toDate: string
  mealType: MealType | null
  reason: string | null | undefined
}

export interface AwayContext {
  /** Today's IST date from the server. */
  today: string
  /** The tracker's start date. */
  trackerStartDate: string
}

export type AwayValidation = { ok: true; reason: string | null } | { ok: false; error: string }

function cleanReason(reason: string | null | undefined): string | null {
  const trimmed = (reason ?? '').trim()
  return trimmed === '' ? null : trimmed
}

/**
 * A reason is compulsory for a future date or for more than one meal in one go (several days, or
 * every meal on a day). One meal today or in the past (for example a forgotten meal) needs none.
 */
export function isAwayReasonRequired(
  draft: Pick<AwayDraft, 'fromDate' | 'toDate' | 'mealType'>,
  today: string,
): boolean {
  return draft.fromDate > today || draft.toDate > draft.fromDate || draft.mealType === null
}

export function validateAwayEntry(draft: AwayDraft, context: AwayContext): AwayValidation {
  if (!isValidIsoDate(draft.fromDate) || !isValidIsoDate(draft.toDate)) {
    return { ok: false, error: 'Pick a valid date.' }
  }
  if (draft.toDate < draft.fromDate) {
    return { ok: false, error: 'The last day cannot be before the first day.' }
  }
  if (daysBetween(draft.fromDate, draft.toDate) > AWAY_MAX_RANGE_DAYS) {
    return { ok: false, error: 'You can mark at most one year at a time.' }
  }
  if (draft.fromDate < context.trackerStartDate) {
    return { ok: false, error: 'Away days cannot start before the plan start date.' }
  }
  if (draft.toDate > addDays(context.today, AWAY_MAX_DAYS_AHEAD)) {
    return { ok: false, error: 'That date is too far ahead.' }
  }

  const reason = cleanReason(draft.reason)
  if (reason !== null && reason.length > AWAY_REASON_MAX_LENGTH) {
    return { ok: false, error: 'Keep the reason under ' + AWAY_REASON_MAX_LENGTH + ' characters.' }
  }
  if (isAwayReasonRequired(draft, context.today) && (reason === null || reason.length < AWAY_REASON_MIN_LENGTH)) {
    return {
      ok: false,
      error: 'Please add a short reason (at least ' + AWAY_REASON_MIN_LENGTH + ' letters) for a future date or for more than one meal.',
    }
  }
  return { ok: true, reason }
}
