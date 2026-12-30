import { AWAY_MAX_RANGE_DAYS } from '@/lib/tracker/away-rules'
import { addDays, daysBetween, isValidIsoDate, isoWeekday, lastDayOfMonths } from '@/lib/tracker/dates'
import type { MealType, TrackerAway, TrackerInput, TrackerPlan, TrackerSlot } from '@/lib/tracker/types'

/** A plan that has not finished within about ten years is treated as having no end date. */
export const MAX_PROJECTION_DAYS = 3660

const MEAL_ORDER: readonly MealType[] = ['breakfast', 'lunch', 'dinner']

interface AwayMark {
  reason: string | null
}

interface DayAway {
  /** An entry that covers every meal that day. */
  whole: AwayMark | null
  meals: Partial<Record<MealType, AwayMark>>
}

export type AwayIndex = Map<string, DayAway>
export type SlotsByWeekday = Map<number, MealType[]>

function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

/** Keeps a reason when there is one; a later entry without a reason never erases an earlier one. */
function mergeMark(existing: AwayMark | null | undefined, reason: string | null): AwayMark {
  if (existing && existing.reason) return existing
  return { reason }
}

/** Expands the away entries into one record per day. Entries with bad dates are ignored. */
export function buildAwayIndex(away: TrackerAway[]): AwayIndex {
  const index: AwayIndex = new Map()
  for (const entry of away) {
    if (!isValidIsoDate(entry.fromDate) || !isValidIsoDate(entry.toDate)) continue
    const length = daysBetween(entry.fromDate, entry.toDate)
    if (length < 0 || length > AWAY_MAX_RANGE_DAYS) continue
    const reason = entry.reason && entry.reason.trim() !== '' ? entry.reason.trim() : null
    for (let offset = 0; offset <= length; offset += 1) {
      const date = addDays(entry.fromDate, offset)
      const day = index.get(date) ?? { whole: null, meals: {} }
      if (entry.mealType === null) {
        day.whole = mergeMark(day.whole, reason)
      } else {
        day.meals[entry.mealType] = mergeMark(day.meals[entry.mealType], reason)
      }
      index.set(date, day)
    }
  }
  return index
}

export function isAway(index: AwayIndex, date: string, meal: MealType): boolean {
  const day = index.get(date)
  return day !== undefined && (day.whole !== null || day.meals[meal] !== undefined)
}

/** The reason for an away meal: the meal's own entry first, then a whole-day entry. */
export function awayReason(index: AwayIndex, date: string, meal: MealType): string | null {
  const day = index.get(date)
  if (!day) return null
  const own = day.meals[meal]
  if (own && own.reason) return own.reason
  if (day.whole && day.whole.reason) return day.whole.reason
  return null
}

export function groupSlotsByWeekday(slots: TrackerSlot[]): SlotsByWeekday {
  const byWeekday: SlotsByWeekday = new Map()
  for (const slot of slots) {
    if (slot.weekday < 1 || slot.weekday > 7 || Math.floor(slot.weekday) !== slot.weekday) continue
    if (!isMealType(slot.mealType)) continue
    const meals = byWeekday.get(slot.weekday) ?? []
    if (meals.indexOf(slot.mealType) === -1) meals.push(slot.mealType)
    byWeekday.set(slot.weekday, meals)
  }
  byWeekday.forEach((meals, weekday) => {
    byWeekday.set(weekday, MEAL_ORDER.filter((meal) => meals.indexOf(meal) !== -1))
  })
  return byWeekday
}

function baseEndDate(plan: TrackerPlan): string {
  return plan.planUnit === 'days'
    ? addDays(plan.startDate, plan.planQuantity - 1)
    : lastDayOfMonths(plan.startDate, plan.planQuantity)
}

function isFullyAway(index: AwayIndex, slotsByWeekday: SlotsByWeekday, date: string): boolean {
  const meals = slotsByWeekday.get(isoWeekday(date))
  if (!meals || meals.length === 0) return false
  return meals.every((meal) => isAway(index, date, meal))
}

/**
 * The last day of the plan, or null if it cannot be found.
 * - meals: the day the plan's last meal is eaten. A skipped meal is given back (skipped meals do
 *   not use up the plan) when `skipsExtendPlan` is true, and is lost when it is false.
 * - days / months: the calendar window, moved later by one day for every day on which all of the
 *   student's meals are away (only when `skipsExtendPlan` is true). Days with no meal scheduled
 *   (a weekly off) are never "away" days, they simply sit inside the window.
 */
interface PlanEnd {
  date: string
  /** The plan's last meal on that day (meals plans only). Later meals the same day are outside the plan. */
  meal: MealType | null
}

function computeEnd(
  plan: TrackerPlan,
  slotsByWeekday: SlotsByWeekday,
  index: AwayIndex,
  countAway: boolean,
): PlanEnd | null {
  const useAway = countAway && plan.skipsExtendPlan

  if (plan.planUnit === 'meals') {
    let consumed = 0
    for (let offset = 0; offset < MAX_PROJECTION_DAYS; offset += 1) {
      const date = addDays(plan.startDate, offset)
      const meals = slotsByWeekday.get(isoWeekday(date))
      if (!meals) continue
      for (const meal of meals) {
        if (useAway && isAway(index, date, meal)) continue
        consumed += 1
        if (consumed >= plan.planQuantity) return { date, meal }
      }
    }
    return null
  }

  const base = baseEndDate(plan)
  if (!useAway) return { date: base, meal: null }

  let end = base
  for (let pass = 0; pass < 400; pass += 1) {
    let awayDays = 0
    for (let date = plan.startDate; date <= end; date = addDays(date, 1)) {
      if (isFullyAway(index, slotsByWeekday, date)) awayDays += 1
    }
    const next = addDays(base, awayDays)
    if (next === end) break
    end = next
    if (daysBetween(plan.startDate, end) > MAX_PROJECTION_DAYS) return null
  }
  return { date: end, meal: null }
}

function countSlotsBetween(startDate: string, endDate: string, slotsByWeekday: SlotsByWeekday): number {
  let total = 0
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    total += (slotsByWeekday.get(isoWeekday(date)) ?? []).length
  }
  return total
}

export interface ResolvedPlan {
  slotsByWeekday: SlotsByWeekday
  index: AwayIndex
  /** With every skipped meal taken into account. */
  endDate: string | null
  /** The plan's last meal on `endDate` (meals plans only); later meals that day are outside the plan. */
  endMeal: MealType | null
  /** As if nothing had been skipped. */
  originalEndDate: string | null
  /** Meals the plan holds with nothing skipped. */
  mealsBought: number | null
}

/** Checks the input and works out the end dates. Returns null when the input cannot be calculated. */
export function resolvePlan(input: TrackerInput): ResolvedPlan | null {
  const { plan } = input
  if (!isValidIsoDate(plan.startDate) || !isValidIsoDate(input.today)) return null
  if (Math.floor(plan.planQuantity) !== plan.planQuantity || plan.planQuantity < 1) return null

  const slotsByWeekday = groupSlotsByWeekday(input.slots)
  if (slotsByWeekday.size === 0) return null

  const index = buildAwayIndex(input.away)
  const end = computeEnd(plan, slotsByWeekday, index, true)
  const endDate = end ? end.date : null
  const endMeal = end ? end.meal : null
  const originalEnd = computeEnd(plan, slotsByWeekday, index, false)
  const originalEndDate = originalEnd ? originalEnd.date : null

  let mealsBought: number | null = null
  if (plan.planUnit === 'meals') {
    mealsBought = plan.planQuantity
  } else if (originalEndDate !== null) {
    mealsBought = countSlotsBetween(plan.startDate, originalEndDate, slotsByWeekday)
  }

  return { slotsByWeekday, index, endDate, endMeal, originalEndDate, mealsBought }
}

/** True when this meal comes after the plan's last meal. */
export function isAfterPlan(resolved: ResolvedPlan, date: string, meal: MealType): boolean {
  if (resolved.endDate === null) return false
  if (date > resolved.endDate) return true
  if (date < resolved.endDate || resolved.endMeal === null) return false
  return MEAL_ORDER.indexOf(meal) > MEAL_ORDER.indexOf(resolved.endMeal)
}
