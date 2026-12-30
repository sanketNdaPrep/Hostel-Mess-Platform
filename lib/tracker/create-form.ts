import { addDays, isValidIsoDate } from '@/lib/tracker/dates'
import type { MealType, TrackerPlanUnit, TrackerSlot } from '@/lib/tracker/types'

export type TrackerServiceType = 'mess_dine_in' | 'tiffin_delivery'

export const MEAL_CHOICES: readonly { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
]

/** ISO weekday numbers, Monday first. */
export const DAY_CHOICES: readonly { value: number; short: string; long: string }[] = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
]

/** Same limits as the database (see the personal_trackers table checks). */
export const TRACKER_LIMITS = {
  nameMin: 2,
  nameMax: 80,
  quantity: { meals: { min: 1, max: 2000 }, days: { min: 1, max: 400 }, months: { min: 1, max: 12 } },
  priceMaxMinor: 10_000_000,
  startDaysBack: 365,
  startDaysAhead: 120,
} as const

export const PLAN_UNIT_LABELS: Record<TrackerPlanUnit, { choice: string; one: string; many: string }> = {
  meals: { choice: 'A number of meals', one: 'meal', many: 'meals' },
  days: { choice: 'A number of days', one: 'day', many: 'days' },
  months: { choice: 'Calendar months', one: 'month', many: 'months' },
}

export const SERVICE_TYPE_LABELS: Record<TrackerServiceType, string> = {
  mess_dine_in: 'I eat at the mess',
  tiffin_delivery: 'Tiffin is delivered to me',
}

/** Everything the form sends, still as text. */
export interface RawTrackerForm {
  messId: string
  messName: string
  serviceType: string
  meals: string[]
  days: string[]
  startDate: string
  planUnit: string
  planQuantity: string
  skipsExtendPlan: string
  price: string
}

export interface TrackerCreateValue {
  messId: string | null
  messName: string
  serviceType: TrackerServiceType
  startDate: string
  planUnit: TrackerPlanUnit
  planQuantity: number
  skipsExtendPlan: boolean
  pricePaidMinor: number | null
  slots: TrackerSlot[]
}

export type TrackerFormField = 'messName' | 'serviceType' | 'meals' | 'days' | 'startDate' | 'planUnit' | 'planQuantity' | 'skipsExtendPlan' | 'price'
export type TrackerFormErrors = Partial<Record<TrackerFormField, string>>

export type ParsedTrackerForm =
  | { ok: true; value: TrackerCreateValue }
  | { ok: false; errors: TrackerFormErrors }

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

function isPlanUnit(value: string): value is TrackerPlanUnit {
  return value === 'meals' || value === 'days' || value === 'months'
}

function isServiceType(value: string): value is TrackerServiceType {
  return value === 'mess_dine_in' || value === 'tiffin_delivery'
}

/** Rupees typed by the student ("3,500" or "3500.50") to paise. Returns null when it is not a valid amount. */
export function rupeesToMinor(text: string): number | null {
  const cleaned = text.replace(/[,\s₹]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

export function trackerStartDateRange(today: string): { min: string; max: string } {
  return { min: addDays(today, -TRACKER_LIMITS.startDaysBack), max: addDays(today, TRACKER_LIMITS.startDaysAhead) }
}

/**
 * Checks what the student filled in and turns it into the values for `create_personal_tracker`.
 * The database repeats the important rules; this gives friendly, per-field messages first.
 * `today` must be the server's IST date.
 */
export function parseTrackerForm(raw: RawTrackerForm, today: string): ParsedTrackerForm {
  const errors: TrackerFormErrors = {}

  const messId = raw.messId.trim()
  if (messId !== '' && !UUID_PATTERN.test(messId)) errors.messName = 'This mess link is not valid. Go back and choose the mess again.'

  const messName = raw.messName.replace(/\s+/g, ' ').trim()
  if (messId === '' && messName.length < TRACKER_LIMITS.nameMin) errors.messName = 'Type the name of your mess or tiffin service (at least 2 letters).'
  else if (messName.length > TRACKER_LIMITS.nameMax) errors.messName = 'Keep the name under 80 characters.'

  const serviceType = raw.serviceType
  if (!isServiceType(serviceType)) errors.serviceType = 'Choose how you get your meals.'

  const meals = raw.meals.filter(isMealType).filter((meal, index, all) => all.indexOf(meal) === index)
  if (meals.length === 0) errors.meals = 'Choose at least one meal you take.'

  const days = raw.days
    .map((day) => Number(day))
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
    .filter((day, index, all) => all.indexOf(day) === index)
  if (days.length === 0) errors.days = 'Choose at least one day you take meals.'

  const range = trackerStartDateRange(today)
  if (!isValidIsoDate(raw.startDate)) errors.startDate = 'Pick the day your plan started or will start.'
  else if (raw.startDate < range.min) errors.startDate = 'The start date can be at most a year ago.'
  else if (raw.startDate > range.max) errors.startDate = 'The start date can be at most 120 days from now.'

  const planUnit = raw.planUnit
  let planQuantity = 0
  if (!isPlanUnit(planUnit)) {
    errors.planUnit = 'Choose how your plan is counted.'
  } else {
    const limits = TRACKER_LIMITS.quantity[planUnit]
    const text = raw.planQuantity.trim()
    planQuantity = /^\d+$/.test(text) ? Number(text) : 0
    if (planQuantity < limits.min || planQuantity > limits.max) {
      errors.planQuantity = 'Enter a whole number from ' + limits.min + ' to ' + limits.max + '.'
    }
  }

  if (raw.skipsExtendPlan !== 'yes' && raw.skipsExtendPlan !== 'no') errors.skipsExtendPlan = 'Tell us what happens to a meal you skip.'

  let pricePaidMinor: number | null = null
  if (raw.price.trim() !== '') {
    const minor = rupeesToMinor(raw.price)
    if (minor === null || minor > TRACKER_LIMITS.priceMaxMinor) errors.price = 'Enter an amount in rupees, up to 1,00,000 (or leave it empty).'
    else pricePaidMinor = minor
  }

  if (Object.keys(errors).length > 0 || !isPlanUnit(planUnit) || !isServiceType(serviceType)) {
    return { ok: false, errors }
  }

  const slots: TrackerSlot[] = []
  for (const weekday of days.slice().sort((a, b) => a - b)) {
    for (const mealType of meals) slots.push({ weekday, mealType })
  }

  return {
    ok: true,
    value: {
      messId: messId === '' ? null : messId,
      messName,
      serviceType,
      startDate: raw.startDate,
      planUnit,
      planQuantity,
      skipsExtendPlan: raw.skipsExtendPlan === 'yes',
      pricePaidMinor,
      slots,
    },
  }
}
