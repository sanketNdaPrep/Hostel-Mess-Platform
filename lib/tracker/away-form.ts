import { validateAwayEntry, type AwayContext } from '@/lib/tracker/away-rules'
import type { MealType } from '@/lib/tracker/types'

/** What the "mark away" form sends, still as text. `meal` is `all` or a meal type. */
export interface RawAwayForm {
  fromDate: string
  toDate: string
  meal: string
  reason: string
}

export interface AwayEntryValue {
  fromDate: string
  toDate: string
  mealType: MealType | null
  reason: string | null
}

export type ParsedAwayForm = { ok: true; value: AwayEntryValue } | { ok: false; error: string }

function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

/**
 * Checks the "mark away" form. An empty last day means a single day. `trackerMeals` are the meals the
 * tracker actually has, so a student cannot mark a meal they do not take. Rules come from `away-rules`.
 */
export function parseAwayForm(raw: RawAwayForm, trackerMeals: MealType[], context: AwayContext): ParsedAwayForm {
  const fromDate = raw.fromDate.trim()
  const toDate = raw.toDate.trim() === '' ? fromDate : raw.toDate.trim()

  let mealType: MealType | null
  if (raw.meal === 'all') {
    mealType = null
  } else if (isMealType(raw.meal)) {
    if (trackerMeals.indexOf(raw.meal) === -1) return { ok: false, error: 'That meal is not part of this tracker.' }
    mealType = raw.meal
  } else {
    return { ok: false, error: 'Choose which meals you are away for.' }
  }

  const checked = validateAwayEntry({ fromDate, toDate, mealType, reason: raw.reason }, context)
  if (!checked.ok) return { ok: false, error: checked.error }
  return { ok: true, value: { fromDate, toDate, mealType, reason: checked.reason } }
}
