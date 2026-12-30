import { describe, expect, it } from 'vitest'
import { calculateTrackerSummary } from '@/lib/tracker/summary'
import type { MealType, TrackerAway, TrackerInput, TrackerPlan, TrackerSlot } from '@/lib/tracker/types'

// 2026-12-01 is a Tuesday, so 2026-12-07 is a Monday.
function slotsFor(weekdays: number[], meals: MealType[]): TrackerSlot[] {
  const slots: TrackerSlot[] = []
  for (const weekday of weekdays) for (const mealType of meals) slots.push({ weekday, mealType })
  return slots
}

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]
const WEEKDAYS = [1, 2, 3, 4, 5]

function plan(overrides: Partial<TrackerPlan> = {}): TrackerPlan {
  return { startDate: '2026-12-01', planUnit: 'meals', planQuantity: 60, skipsExtendPlan: true, pricePaidMinor: null, ...overrides }
}

function input(overrides: Partial<TrackerInput> = {}): TrackerInput {
  return { plan: plan(), slots: slotsFor(EVERY_DAY, ['lunch', 'dinner']), away: [], today: '2026-12-10', ...overrides }
}

function away(fromDate: string, toDate: string, mealType: MealType | null = null, reason: string | null = 'Away'): TrackerAway {
  return { fromDate, toDate, mealType, reason }
}

describe('meals plan', () => {
  it('counts eaten and left meals and finds the end date with nothing skipped', () => {
    const summary = calculateTrackerSummary(input())
    expect(summary).toMatchObject({
      projectionAvailable: true,
      phase: 'running',
      eatenMeals: 18,
      skippedMeals: 0,
      leftMeals: 42,
      mealsBought: 60,
      endDate: '2026-12-30',
      originalEndDate: '2026-12-30',
      extendedByDays: 0,
      daysLeft: 21,
    })
  })

  it('moves the end date later when skipped meals are given back', () => {
    const summary = calculateTrackerSummary(input({ away: [away('2026-12-05', '2026-12-05')] }))
    expect(summary.eatenMeals).toBe(16)
    expect(summary.skippedMeals).toBe(2)
    expect(summary.leftMeals).toBe(44)
    expect(summary.eatenMeals + (summary.leftMeals ?? 0)).toBe(60)
    expect(summary.endDate).toBe('2026-12-31')
    expect(summary.extendedByDays).toBe(1)
  })

  it('keeps the end date when skipped meals are lost', () => {
    const summary = calculateTrackerSummary(input({ plan: plan({ skipsExtendPlan: false }), away: [away('2026-12-05', '2026-12-05')] }))
    expect(summary.endDate).toBe('2026-12-30')
    expect(summary.extendedByDays).toBe(0)
    expect(summary.eatenMeals).toBe(16)
    expect(summary.skippedMeals).toBe(2)
    expect(summary.leftMeals).toBe(42)
    expect(summary.eatenMeals + summary.skippedMeals + (summary.leftMeals ?? 0)).toBe(60)
  })

  it('counts a skipped meal in the future as upcoming and ends on the right meal', () => {
    const summary = calculateTrackerSummary(input({ away: [away('2026-12-12', '2026-12-12', 'lunch')] }))
    expect(summary.skippedMeals).toBe(1)
    expect(summary.skippedUpcomingMeals).toBe(1)
    expect(summary.endDate).toBe('2026-12-31')
    expect(summary.leftMeals).toBe(41 + 1)
  })

  it('follows the weekdays the student takes meals on', () => {
    const base = input({
      plan: plan({ startDate: '2026-12-07', planQuantity: 10 }),
      slots: slotsFor(WEEKDAYS, ['lunch']),
      today: '2026-12-07',
    })
    const plain = calculateTrackerSummary(base)
    expect(plain.endDate).toBe('2026-12-18')
    expect(plain.leftMeals).toBe(10)
    expect(plain.eatenMeals).toBe(0)

    const withTrip = calculateTrackerSummary({ ...base, away: [away('2026-12-14', '2026-12-15')] })
    expect(withTrip.endDate).toBe('2026-12-22')
    expect(withTrip.originalEndDate).toBe('2026-12-18')
    expect(withTrip.extendedByDays).toBe(4)
    expect(withTrip.skippedMeals).toBe(2)
    expect(withTrip.leftMeals).toBe(10)
  })

  it('handles a plan that has not started and one that has finished', () => {
    const slots = slotsFor(WEEKDAYS, ['lunch'])
    const notStarted = calculateTrackerSummary(input({ plan: plan({ startDate: '2026-12-07', planQuantity: 10 }), slots, today: '2026-12-01' }))
    expect(notStarted.phase).toBe('not_started')
    expect(notStarted.eatenMeals).toBe(0)
    expect(notStarted.leftMeals).toBe(10)
    expect(notStarted.daysLeft).toBe(12)

    const finished = calculateTrackerSummary(input({ plan: plan({ startDate: '2026-12-07', planQuantity: 10 }), slots, today: '2026-12-30' }))
    expect(finished.phase).toBe('finished')
    expect(finished.eatenMeals).toBe(10)
    expect(finished.leftMeals).toBe(0)
    expect(finished.daysLeft).toBe(0)
  })

  it('works out the cost of a meal and of the skipped ones', () => {
    const summary = calculateTrackerSummary(input({ plan: plan({ pricePaidMinor: 350000 }), away: [away('2026-12-05', '2026-12-05')] }))
    expect(summary.costPerMealMinor).toBe(5833)
    expect(summary.skippedValueMinor).toBe(2 * 5833)
    expect(summary.eatenValueMinor).toBe(16 * 5833)
  })

  it('gives no money figures when the price is not entered', () => {
    const summary = calculateTrackerSummary(input())
    expect(summary.costPerMealMinor).toBeNull()
    expect(summary.skippedValueMinor).toBeNull()
  })
})

describe('days and months plans', () => {
  const daysPlan = (overrides: Partial<TrackerPlan> = {}) => plan({ planUnit: 'days', planQuantity: 30, ...overrides })

  it('runs for calendar days and counts the meals inside the window', () => {
    const summary = calculateTrackerSummary(input({ plan: daysPlan() }))
    expect(summary.endDate).toBe('2026-12-30')
    expect(summary.mealsBought).toBe(60)
    expect(summary.eatenMeals).toBe(18)
    expect(summary.leftMeals).toBe(42)
  })

  it('moves the window by one day for each day with every meal away', () => {
    const summary = calculateTrackerSummary(input({ plan: daysPlan(), away: [away('2026-12-05', '2026-12-05')] }))
    expect(summary.endDate).toBe('2026-12-31')
    expect(summary.extendedByDays).toBe(1)
    expect(summary.skippedMeals).toBe(2)
    expect(summary.eatenMeals).toBe(16)
    expect(summary.leftMeals).toBe(44)
  })

  it('does not move the window when only one of the day\'s meals is away', () => {
    const summary = calculateTrackerSummary(input({ plan: daysPlan(), away: [away('2026-12-05', '2026-12-05', 'lunch')] }))
    expect(summary.endDate).toBe('2026-12-30')
    expect(summary.skippedMeals).toBe(1)
  })

  it('does not move the window when skipped days are lost', () => {
    const summary = calculateTrackerSummary(input({ plan: daysPlan({ skipsExtendPlan: false }), away: [away('2026-12-05', '2026-12-05')] }))
    expect(summary.endDate).toBe('2026-12-30')
    expect(summary.skippedMeals).toBe(2)
  })

  it('keeps extending when the new last days are away too', () => {
    const summary = calculateTrackerSummary(input({ plan: daysPlan(), away: [away('2026-12-30', '2026-12-31')] }))
    expect(summary.endDate).toBe('2027-01-01')
    expect(summary.extendedByDays).toBe(2)
  })

  it('ignores a weekly off day: no meals that day, so nothing to skip or extend', () => {
    const summary = calculateTrackerSummary({
      plan: plan({ planUnit: 'days', planQuantity: 14, startDate: '2026-12-07' }),
      slots: slotsFor([1, 2, 3, 4, 5, 6], ['lunch']),
      away: [away('2026-12-13', '2026-12-13')],
      today: '2026-12-07',
    })
    expect(summary.endDate).toBe('2026-12-20')
    expect(summary.mealsBought).toBe(12)
    expect(summary.skippedMeals).toBe(0)
  })

  it('ends a months plan the day before the same date in the last month', () => {
    const monthly = (startDate: string, quantity: number) =>
      calculateTrackerSummary(input({ plan: plan({ planUnit: 'months', planQuantity: quantity, startDate }), today: startDate })).endDate
    expect(monthly('2026-12-01', 1)).toBe('2026-12-31')
    expect(monthly('2026-12-15', 2)).toBe('2027-02-14')
    expect(monthly('2027-01-31', 1)).toBe('2027-02-27')
  })
})

describe('edge cases', () => {
  it('reports no projection without any meals, with a bad date or with a bad plan size', () => {
    expect(calculateTrackerSummary(input({ slots: [] })).projectionAvailable).toBe(false)
    expect(calculateTrackerSummary(input({ plan: plan({ startDate: '2026-02-30' }) })).projectionAvailable).toBe(false)
    expect(calculateTrackerSummary(input({ plan: plan({ planQuantity: 0 }) })).projectionAvailable).toBe(false)
    expect(calculateTrackerSummary(input({ today: 'soon' })).projectionAvailable).toBe(false)
  })

  it('ignores duplicate meals, unknown weekdays and away entries with bad dates', () => {
    const slots: TrackerSlot[] = [...slotsFor(EVERY_DAY, ['lunch', 'dinner']), { weekday: 1, mealType: 'lunch' }, { weekday: 9, mealType: 'dinner' }]
    const summary = calculateTrackerSummary(input({ slots, away: [away('2026-02-30', '2026-03-01')] }))
    expect(summary.eatenMeals).toBe(18)
    expect(summary.skippedMeals).toBe(0)
  })

  it('gives no end date for a plan that cannot finish within ten years, but still counts what is past', () => {
    const summary = calculateTrackerSummary(input({ plan: plan({ planQuantity: 2000 }), slots: slotsFor([1], ['lunch']) }))
    expect(summary.projectionAvailable).toBe(false)
    expect(summary.endDate).toBeNull()
    expect(summary.leftMeals).toBeNull()
    expect(summary.eatenMeals).toBe(1)
  })
})
