import { addDays, isValidIsoDate, isoWeekday } from '@/lib/tracker/dates'
import { DAY_CHOICES, MEAL_CHOICES, SERVICE_TYPE_LABELS, type TrackerServiceType } from '@/lib/tracker/create-form'
import type { MealType, TrackerPlanUnit, TrackerSlot } from '@/lib/tracker/types'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "60 meals", "1 meal", "30 days", "1 month". */
export function planSizeLabel(unit: TrackerPlanUnit, quantity: number): string {
  const noun = unit === 'meals' ? 'meal' : unit === 'days' ? 'day' : 'month'
  return quantity + ' ' + noun + (quantity === 1 ? '' : 's')
}

export function serviceTypeLabel(value: string): string {
  return value === 'mess_dine_in' || value === 'tiffin_delivery' ? SERVICE_TYPE_LABELS[value as TrackerServiceType] : 'Meals'
}

function daysLabel(days: number[]): string {
  const sorted = days.slice().sort((a, b) => a - b)
  const key = sorted.join('')
  if (key === '1234567') return 'Every day'
  if (key === '123456') return 'Mon to Sat'
  if (key === '12345') return 'Mon to Fri'
  return sorted.map((day) => DAY_CHOICES[day - 1].short).join(', ')
}

/** "Lunch, Dinner · Mon to Sat". When days differ in their meals the label says so. */
export function scheduleLabel(slots: TrackerSlot[]): string {
  const mealsByDay = new Map<number, MealType[]>()
  for (const slot of slots) {
    const meals = mealsByDay.get(slot.weekday) ?? []
    if (meals.indexOf(slot.mealType) === -1) meals.push(slot.mealType)
    mealsByDay.set(slot.weekday, meals)
  }
  if (mealsByDay.size === 0) return 'No meals chosen'

  const days = Array.from(mealsByDay.keys())
  const used = new Set<MealType>()
  mealsByDay.forEach((meals) => meals.forEach((meal) => used.add(meal)))
  const mealText = MEAL_CHOICES.filter((choice) => used.has(choice.value)).map((choice) => choice.label).join(', ')

  const signatures = new Set<string>()
  mealsByDay.forEach((meals) => signatures.add(meals.slice().sort().join('+')))
  const uniform = signatures.size === 1
  return mealText + ' · ' + daysLabel(days) + (uniform ? '' : ' (meals differ by day)')
}

export function progressPercent(eatenMeals: number, mealsBought: number | null): number {
  if (mealsBought === null || mealsBought <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((eatenMeals / mealsBought) * 100)))
}

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Reads `?month=YYYY-MM`; anything else (or a month more than 5 years away) becomes the month of `today`. */
export function parseMonthParam(value: string | undefined, today: string): string {
  const fallback = today.slice(0, 7)
  if (!value || !MONTH_PATTERN.test(value)) return fallback
  const year = Number(value.slice(0, 4))
  const todayYear = Number(today.slice(0, 4))
  return Math.abs(year - todayYear) > 5 ? fallback : value
}

export function shiftMonth(month: string, delta: number): string {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + delta
  const year = Math.floor(index / 12)
  const monthNumber = (index % 12) + 1
  return year + '-' + (monthNumber < 10 ? '0' : '') + monthNumber
}

export function monthLabel(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] + ' ' + month.slice(0, 4)
}

export interface MonthGridRange {
  monthStart: string
  monthEnd: string
  /** The Monday on or before the 1st. */
  gridFrom: string
  /** The Sunday on or after the last day. */
  gridTo: string
}

export function monthGridRange(month: string): MonthGridRange {
  const monthStart = month + '-01'
  const nextMonthStart = shiftMonth(month, 1) + '-01'
  const monthEnd = addDays(nextMonthStart, -1)
  return {
    monthStart,
    monthEnd,
    gridFrom: addDays(monthStart, 1 - isoWeekday(monthStart)),
    gridTo: addDays(monthEnd, 7 - isoWeekday(monthEnd)),
  }
}

/** Monday to Sunday of the week that contains `date`. */
export function weekRange(date: string): { from: string; to: string } {
  if (!isValidIsoDate(date)) return { from: date, to: date }
  const from = addDays(date, 1 - isoWeekday(date))
  return { from, to: addDays(from, 6) }
}
