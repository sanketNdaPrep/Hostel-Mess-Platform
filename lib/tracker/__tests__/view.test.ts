import { describe, expect, it } from 'vitest'
import {
  monthGridRange,
  monthLabel,
  parseMonthParam,
  planSizeLabel,
  progressPercent,
  scheduleLabel,
  serviceTypeLabel,
  shiftMonth,
  weekRange,
} from '@/lib/tracker/view'
import type { MealType, TrackerSlot } from '@/lib/tracker/types'

function slots(days: number[], meals: MealType[]): TrackerSlot[] {
  return days.flatMap((weekday) => meals.map((mealType) => ({ weekday, mealType })))
}

describe('labels', () => {
  it('words the plan size with the right plural', () => {
    expect(planSizeLabel('meals', 60)).toBe('60 meals')
    expect(planSizeLabel('meals', 1)).toBe('1 meal')
    expect(planSizeLabel('days', 30)).toBe('30 days')
    expect(planSizeLabel('months', 1)).toBe('1 month')
    expect(planSizeLabel('months', 2)).toBe('2 months')
  })

  it('names the service type and falls back for unknown values', () => {
    expect(serviceTypeLabel('mess_dine_in')).toBe('I eat at the mess')
    expect(serviceTypeLabel('tiffin_delivery')).toBe('Tiffin is delivered to me')
    expect(serviceTypeLabel('other')).toBe('Meals')
  })

  it('describes meals and days compactly', () => {
    expect(scheduleLabel(slots([1, 2, 3, 4, 5, 6, 7], ['lunch', 'dinner']))).toBe('Lunch, Dinner · Every day')
    expect(scheduleLabel(slots([1, 2, 3, 4, 5, 6], ['dinner', 'breakfast']))).toBe('Breakfast, Dinner · Mon to Sat')
    expect(scheduleLabel(slots([1, 2, 3, 4, 5], ['lunch']))).toBe('Lunch · Mon to Fri')
    expect(scheduleLabel(slots([2, 4, 7], ['lunch']))).toBe('Lunch · Tue, Thu, Sun')
    expect(scheduleLabel([])).toBe('No meals chosen')
  })

  it('says so when days have different meals', () => {
    const mixed = [...slots([1, 2], ['lunch', 'dinner']), ...slots([3], ['lunch'])]
    expect(scheduleLabel(mixed)).toBe('Lunch, Dinner · Mon, Tue, Wed (meals differ by day)')
  })
})

describe('progressPercent', () => {
  it('rounds and stays between 0 and 100', () => {
    expect(progressPercent(18, 60)).toBe(30)
    expect(progressPercent(1, 3)).toBe(33)
    expect(progressPercent(70, 60)).toBe(100)
    expect(progressPercent(5, null)).toBe(0)
    expect(progressPercent(5, 0)).toBe(0)
  })
})

describe('months', () => {
  it('reads the month from the address and falls back to the current one', () => {
    expect(parseMonthParam('2027-02', '2026-12-30')).toBe('2027-02')
    expect(parseMonthParam(undefined, '2026-12-30')).toBe('2026-12')
    expect(parseMonthParam('2027-13', '2026-12-30')).toBe('2026-12')
    expect(parseMonthParam('abc', '2026-12-30')).toBe('2026-12')
    expect(parseMonthParam('2040-01', '2026-12-30')).toBe('2026-12')
  })

  it('moves between months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(shiftMonth('2026-03', -3)).toBe('2025-12')
    expect(shiftMonth('2026-12', 0)).toBe('2026-12')
  })

  it('labels a month', () => {
    expect(monthLabel('2026-12')).toBe('December 2026')
    expect(monthLabel('2027-02')).toBe('February 2027')
  })

  it('builds whole Monday-to-Sunday weeks around the month', () => {
    // 2026-12-01 is a Tuesday, 2026-12-31 a Thursday.
    expect(monthGridRange('2026-12')).toEqual({ monthStart: '2026-12-01', monthEnd: '2026-12-31', gridFrom: '2026-11-30', gridTo: '2027-01-03' })
    // February 2027 starts on a Monday and ends on a Sunday.
    expect(monthGridRange('2027-02')).toEqual({ monthStart: '2027-02-01', monthEnd: '2027-02-28', gridFrom: '2027-02-01', gridTo: '2027-02-28' })
    expect(monthGridRange('2028-02').monthEnd).toBe('2028-02-29')
  })

  it('finds the week of a date', () => {
    expect(weekRange('2026-12-30')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
    expect(weekRange('2026-12-28')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
    expect(weekRange('2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
  })
})
