/**
 * "I wasn't served": which recent meals a student may still report, and how a report is worded.
 *
 * The database (`public.raise_not_served_dispute`) is the authority. These helpers only decide what to SHOW, and must
 * mirror it: a meal can be reported once it is over (the mess's service end time, else its cutoff time) and until
 * 00:00 IST on meal date + 3 (`private.no_show_window_closes_at`). A meal the student paused, or one already settled,
 * disputed or credited, cannot be reported. Nothing here edits the ledger.
 */
import { addDaysToIstDate, type IstDateTime } from '@/lib/ledger/ist'

/** Same value as the database: the window closes at 00:00 IST on meal date + this many days. */
export const NOT_SERVED_WINDOW_DAYS = 3
export const NOT_SERVED_REASON_MIN_LENGTH = 3
export const NOT_SERVED_REASON_MAX_LENGTH = 500

export type ReportableMealType = 'breakfast' | 'lunch' | 'dinner'

export type ReportEventInput = {
  id: string
  event_no: number
  meal_date: string
  meal_type: string
  event_type: string
  related_event_id: string | null
}

export type ReportSettingInput = {
  meal_type: string
  cutoff_time: string | null
  service_end_time: string | null
}

export type ReportableMealState =
  /** The student can report it now. */
  | 'can_report'
  /** A dispute is already open. */
  | 'reported'
  /** A reviewer already resolved a dispute on it. */
  | 'resolved'
  /** The mess itself said it did not serve it; the meal was credited back. */
  | 'credited'
  /** Counted as eaten; the window has closed (not expected inside the window, handled anyway). */
  | 'settled'

export type ReportableMeal = {
  key: string
  subscriptionId: string
  mealDate: string
  mealType: ReportableMealType
  state: ReportableMealState
  /** IST date at whose 00:00 the window closes (the report can be sent until the end of the day before). */
  lastDay: string
}

/** Postgres `time` comes back as HH:MM:SS; tolerate HH:MM. */
function normalizeTime(value: string): string {
  return value.length === 5 ? value + ':00' : value
}

/** The IST date on which a report is no longer possible from 00:00: meal date + 3 days. */
export function notServedWindowClosesOn(mealDate: string): string {
  return addDaysToIstDate(mealDate, NOT_SERVED_WINDOW_DAYS)
}

/** Last IST calendar day on which the meal can still be reported (the day before the window closes). */
export function notServedLastDay(mealDate: string): string {
  return addDaysToIstDate(mealDate, NOT_SERVED_WINDOW_DAYS - 1)
}

type ReportInput = {
  subscriptionId: string
  mealTypes: ReportableMealType[]
  settings: ReportSettingInput[]
  events: ReportEventInput[]
  /** The server's current IST date and time. */
  now: IstDateTime
}

/**
 * Meals from the last three IST days that are over, were scheduled, were not paused, and whose report window is open
 * or whose outcome the student may want to see. Newest first.
 */
export function buildReportableMeals(input: ReportInput): ReportableMeal[] {
  const { subscriptionId, mealTypes, settings, events, now } = input
  const scheduled = new Map<string, ReportEventInput>()
  const latestBySlotId = new Map<string, ReportEventInput>()
  for (const event of events) {
    if (event.event_type === 'SCHEDULED') scheduled.set(event.meal_date + '|' + event.meal_type, event)
  }
  for (const event of events) {
    if (!event.related_event_id) continue
    const current = latestBySlotId.get(event.related_event_id)
    if (!current || event.event_no > current.event_no) latestBySlotId.set(event.related_event_id, event)
  }
  const settingByMeal = new Map(settings.map((setting) => [setting.meal_type, setting]))

  const items: ReportableMeal[] = []
  for (let back = 0; back < NOT_SERVED_WINDOW_DAYS; back += 1) {
    const mealDate = addDaysToIstDate(now.date, -back)
    for (const mealType of mealTypes) {
      const slot = scheduled.get(mealDate + '|' + mealType)
      if (!slot) continue
      const setting = settingByMeal.get(mealType)
      const endTime = setting?.service_end_time ?? setting?.cutoff_time ?? null
      if (!endTime) continue
      // Today's meal must be over; earlier days are over by definition.
      if (mealDate === now.date && normalizeTime(now.time) < normalizeTime(endTime)) continue

      const latest = latestBySlotId.get(slot.id)?.event_type ?? 'SCHEDULED'
      let state: ReportableMealState | null
      switch (latest) {
        case 'SCHEDULED':
        case 'STUDENT_UNPAUSED':
        case 'OWNER_MARKED_SERVED':
          state = 'can_report'
          break
        case 'DISPUTE_OPENED':
          state = 'reported'
          break
        case 'DISPUTE_ADJUSTMENT':
          state = 'resolved'
          break
        case 'OWNER_MARKED_NOT_SERVED':
          state = 'credited'
          break
        case 'AUTO_SETTLED_CONSUMED':
          state = 'settled'
          break
        default:
          state = null // STUDENT_PAUSED and anything unknown: the student was not expecting this meal
      }
      if (state === null) continue
      items.push({
        key: mealDate + '|' + mealType,
        subscriptionId,
        mealDate,
        mealType,
        state,
        lastDay: notServedLastDay(mealDate),
      })
    }
  }

  const order: Record<ReportableMealType, number> = { breakfast: 0, lunch: 1, dinner: 2 }
  items.sort((a, b) => (a.mealDate === b.mealDate ? order[b.mealType] - order[a.mealType] : a.mealDate < b.mealDate ? 1 : -1))
  return items
}

export type NotServedReasonResult = { valid: true; reason: string } | { valid: false; message: string }

/** Collapses stray whitespace and checks the length (the database repeats the 3 to 500 character check). */
export function normalizeNotServedReason(input: unknown): NotServedReasonResult {
  if (typeof input !== 'string') return { valid: false, message: 'Write a short note about what happened.' }
  const reason = input.replace(/\s+/g, ' ').trim()
  if (reason.length < NOT_SERVED_REASON_MIN_LENGTH) {
    return { valid: false, message: 'Write at least ' + NOT_SERVED_REASON_MIN_LENGTH + ' characters so the reviewer understands.' }
  }
  if (reason.length > NOT_SERVED_REASON_MAX_LENGTH) {
    return { valid: false, message: 'Keep it within ' + NOT_SERVED_REASON_MAX_LENGTH + ' characters.' }
  }
  return { valid: true, reason }
}

/** Plain-words message for a database error raised by `raise_not_served_dispute`. */
export function messageForNotServedError(message: string): string {
  if (message.includes('NOT_SERVED_WINDOW_CLOSED')) return 'The 48-hour window to report this meal has closed.'
  if (message.includes('MEAL_NOT_OVER_YET')) return 'This meal is not over yet. You can report it once the service time has ended.'
  if (message.includes('MEAL_SLOT_ALREADY_FINALIZED')) return 'This meal has already been reviewed or credited back, so it cannot be reported again.'
  if (message.includes('MEAL_WAS_PAUSED_BY_STUDENT')) return 'You paused this meal, so it was not expected to be served.'
  if (message.includes('MEAL_SLOT_NOT_SCHEDULED')) return 'This meal was not scheduled for you.'
  if (message.includes('MEAL_NOT_AVAILABLE_ON_DATE')) return 'This meal is not available on that date.'
  if (message.includes('SUBSCRIPTION_NOT_CONFIRMED')) return 'Your subscription is not confirmed yet.'
  if (message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) return 'This subscription does not belong to your account.'
  if (message.includes('INVALID_REASON')) return 'Write a note of 3 to 500 characters.'
  if (message.includes('AUTHENTICATION_REQUIRED') || message.includes('STUDENT_ROLE_REQUIRED')) {
    return 'Your student session could not be verified. Please sign in again.'
  }
  return 'We could not send your report. Please try again.'
}
