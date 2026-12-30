import { describe, expect, it } from 'vitest'
import { buildTrackerCalendar, MAX_CALENDAR_DAYS } from '@/lib/tracker/calendar'
import type { TrackerInput } from '@/lib/tracker/types'

const base: TrackerInput = {
  plan: { startDate: '2026-12-07', planUnit: 'meals', planQuantity: 60, skipsExtendPlan: true, pricePaidMinor: null },
  slots: [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
    { weekday, mealType: 'lunch' as const },
    { weekday, mealType: 'dinner' as const },
  ]),
  away: [],
  today: '2026-12-09',
}

function states(days: ReturnType<typeof buildTrackerCalendar>, date: string): string[] {
  return (days.find((day) => day.date === date)?.meals ?? []).map((meal) => meal.state)
}

describe('buildTrackerCalendar', () => {
  it('marks meals as before the plan, eaten, today and upcoming', () => {
    const days = buildTrackerCalendar(base, '2026-12-05', '2026-12-11')
    expect(days).toHaveLength(7)
    expect(states(days, '2026-12-06')).toEqual(['before', 'before'])
    expect(states(days, '2026-12-08')).toEqual(['eaten', 'eaten'])
    expect(states(days, '2026-12-09')).toEqual(['today', 'today'])
    expect(states(days, '2026-12-10')).toEqual(['upcoming', 'upcoming'])
    expect(days.find((day) => day.date === '2026-12-09')?.isToday).toBe(true)
  })

  it('marks away meals with their reason, preferring the meal\'s own reason', () => {
    const days = buildTrackerCalendar(
      {
        ...base,
        away: [
          { fromDate: '2026-12-10', toDate: '2026-12-10', mealType: 'dinner', reason: 'Late class' },
          { fromDate: '2026-12-11', toDate: '2026-12-12', mealType: null, reason: 'Home visit' },
          { fromDate: '2026-12-11', toDate: '2026-12-11', mealType: 'lunch', reason: 'Exam' },
        ],
      },
      '2026-12-10',
      '2026-12-12',
    )
    const dec10 = days[0].meals
    expect(dec10.map((meal) => meal.state)).toEqual(['upcoming', 'away'])
    expect(dec10[1].reason).toBe('Late class')
    expect(dec10[0].reason).toBeNull()

    const dec11 = days[1]
    expect(dec11.isFullyAway).toBe(true)
    expect(dec11.meals.map((meal) => meal.reason)).toEqual(['Exam', 'Home visit'])
    expect(days[0].isFullyAway).toBe(false)
  })

  it('marks meals after the plan ends and shows a weekly off as an empty day', () => {
    const days = buildTrackerCalendar(
      {
        ...base,
        plan: { ...base.plan, planQuantity: 4 },
        slots: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, mealType: 'lunch' as const })),
      },
      '2026-12-09',
      '2026-12-14',
    )
    expect(states(days, '2026-12-09')).toEqual(['today'])
    expect(states(days, '2026-12-10')).toEqual(['upcoming'])
    expect(states(days, '2026-12-11')).toEqual(['after'])
    expect(days.find((day) => day.date === '2026-12-12')?.meals).toEqual([])
    expect(days.find((day) => day.date === '2026-12-12')?.isFullyAway).toBe(false)
  })

  it('moves the "after" boundary when skipped meals extend the plan', () => {
    const input: TrackerInput = {
      ...base,
      plan: { ...base.plan, planQuantity: 4 },
      slots: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, mealType: 'lunch' as const })),
      away: [{ fromDate: '2026-12-10', toDate: '2026-12-10', mealType: 'lunch', reason: 'Trip home' }],
    }
    const days = buildTrackerCalendar(input, '2026-12-09', '2026-12-11')
    expect(states(days, '2026-12-10')).toEqual(['away'])
    expect(states(days, '2026-12-11')).toEqual(['upcoming'])
    expect(states(buildTrackerCalendar(input, '2026-12-14', '2026-12-14'), '2026-12-14')).toEqual(['after'])
  })

  it('marks the meals after the last meal on the final day as outside the plan', () => {
    const days = buildTrackerCalendar(
      { ...base, plan: { ...base.plan, planQuantity: 3 }, today: '2026-12-07' },
      '2026-12-07',
      '2026-12-09',
    )
    expect(states(days, '2026-12-07')).toEqual(['today', 'today'])
    expect(states(days, '2026-12-08')).toEqual(['upcoming', 'after'])
    expect(states(days, '2026-12-09')).toEqual(['after', 'after'])
  })

  it('returns nothing for bad or oversized ranges and uncalculable plans', () => {
    expect(buildTrackerCalendar(base, '2026-12-11', '2026-12-05')).toEqual([])
    expect(buildTrackerCalendar(base, 'x', '2026-12-05')).toEqual([])
    expect(buildTrackerCalendar(base, '2026-01-01', '2027-12-31').length).toBe(0)
    expect(MAX_CALENDAR_DAYS).toBe(400)
    expect(buildTrackerCalendar({ ...base, slots: [] }, '2026-12-05', '2026-12-11')).toEqual([])
  })
})
