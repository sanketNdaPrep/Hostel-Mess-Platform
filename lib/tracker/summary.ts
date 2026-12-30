import { addDays, daysBetween, isoWeekday } from '@/lib/tracker/dates'
import { MAX_PROJECTION_DAYS, isAfterPlan, isAway, resolvePlan } from '@/lib/tracker/plan'
import type { TrackerInput, TrackerPhase, TrackerSummary } from '@/lib/tracker/types'

function unavailable(): TrackerSummary {
  return {
    projectionAvailable: false,
    phase: null,
    eatenMeals: 0,
    skippedMeals: 0,
    skippedUpcomingMeals: 0,
    leftMeals: null,
    mealsBought: null,
    endDate: null,
    originalEndDate: null,
    extendedByDays: 0,
    daysLeft: null,
    costPerMealMinor: null,
    eatenValueMinor: null,
    skippedValueMinor: null,
  }
}

/**
 * The calculator behind "My tiffin". Everything is derived from the plan, the weekly meals and the
 * away entries; no end date is stored anywhere. A meal before today that was not marked away is
 * assumed eaten (the mess has not confirmed it). Meals today count as left until the day is over.
 */
export function calculateTrackerSummary(input: TrackerInput): TrackerSummary {
  const resolved = resolvePlan(input)
  if (!resolved) return unavailable()

  const { plan, today } = input
  const { slotsByWeekday, index, endDate, originalEndDate, mealsBought } = resolved

  const lastDay = endDate ?? (today < addDays(plan.startDate, MAX_PROJECTION_DAYS) ? today : addDays(plan.startDate, MAX_PROJECTION_DAYS))
  let eaten = 0
  let skipped = 0
  let skippedUpcoming = 0
  let left = 0

  for (let date = plan.startDate; date <= lastDay; date = addDays(date, 1)) {
    const meals = slotsByWeekday.get(isoWeekday(date))
    if (!meals) continue
    for (const meal of meals) {
      if (isAfterPlan(resolved, date, meal)) continue
      if (isAway(index, date, meal)) {
        skipped += 1
        if (date >= today) skippedUpcoming += 1
      } else if (date < today) {
        eaten += 1
      } else {
        left += 1
      }
    }
  }

  let phase: TrackerPhase = 'running'
  if (today < plan.startDate) phase = 'not_started'
  else if (endDate !== null && today > endDate) phase = 'finished'

  let daysLeft: number | null = null
  if (endDate !== null) {
    daysLeft = today > endDate ? 0 : daysBetween(today < plan.startDate ? plan.startDate : today, endDate) + 1
  }

  const extendedByDays =
    endDate !== null && originalEndDate !== null ? Math.max(0, daysBetween(originalEndDate, endDate)) : 0

  const costPerMealMinor =
    plan.pricePaidMinor !== null && mealsBought !== null && mealsBought > 0
      ? Math.round(plan.pricePaidMinor / mealsBought)
      : null

  return {
    projectionAvailable: endDate !== null,
    phase,
    eatenMeals: eaten,
    skippedMeals: skipped,
    skippedUpcomingMeals: skippedUpcoming,
    leftMeals: endDate !== null ? left : null,
    mealsBought,
    endDate,
    originalEndDate,
    extendedByDays,
    daysLeft,
    costPerMealMinor,
    eatenValueMinor: costPerMealMinor !== null ? eaten * costPerMealMinor : null,
    skippedValueMinor: costPerMealMinor !== null ? skipped * costPerMealMinor : null,
  }
}
