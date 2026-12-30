import { addDays, daysBetween, isValidIsoDate, isoWeekday } from '@/lib/tracker/dates'
import { awayReason, isAfterPlan, isAway, resolvePlan } from '@/lib/tracker/plan'
import type { CalendarDay, CalendarMealState, TrackerInput } from '@/lib/tracker/types'

/** The longest stretch the calendar will build in one go (about 13 months). */
export const MAX_CALENDAR_DAYS = 400

/**
 * One cell per meal the student takes, for the week grid and the month view. Uses the same plan
 * maths as the summary, so the counts and the calendar can never disagree.
 * States: before the plan starts, eaten (assumed), today, upcoming, away, and after the plan ends.
 */
export function buildTrackerCalendar(input: TrackerInput, fromDate: string, toDate: string): CalendarDay[] {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate) || toDate < fromDate) return []
  if (daysBetween(fromDate, toDate) + 1 > MAX_CALENDAR_DAYS) return []

  const resolved = resolvePlan(input)
  if (!resolved) return []

  const { plan, today } = input
  const days: CalendarDay[] = []

  for (let date = fromDate; date <= toDate; date = addDays(date, 1)) {
    const mealTypes = resolved.slotsByWeekday.get(isoWeekday(date)) ?? []
    const meals = mealTypes.map((mealType) => {
      let state: CalendarMealState
      if (date < plan.startDate) state = 'before'
      else if (isAfterPlan(resolved, date, mealType)) state = 'after'
      else if (isAway(resolved.index, date, mealType)) state = 'away'
      else if (date < today) state = 'eaten'
      else if (date === today) state = 'today'
      else state = 'upcoming'
      return {
        mealType,
        state,
        reason: state === 'away' ? awayReason(resolved.index, date, mealType) : null,
      }
    })
    days.push({
      date,
      weekday: isoWeekday(date),
      isToday: date === today,
      meals,
      isFullyAway: meals.length > 0 && meals.every((meal) => meal.state === 'away'),
    })
  }
  return days
}
