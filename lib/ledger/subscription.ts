import type { Tables } from '@/types/database'

export type MealType = 'breakfast' | 'lunch' | 'dinner'

type SubscriptionSnapshot = Pick<
  Tables<'subscriptions'>,
  'id' | 'start_date' | 'entitled_meals' | 'meal_types'
>

type LedgerEvent = Pick<
  Tables<'meal_ledger_events'>,
  'event_no' | 'id' | 'subscription_id' | 'meal_date' | 'meal_type' |
  'event_type' | 'related_event_id'
>

type MealAvailability = Pick<
  Tables<'mess_meal_settings'>,
  'meal_type' | 'available_days' | 'is_available'
>

export interface SubscriptionLedgerInput {
  subscription: SubscriptionSnapshot
  events: LedgerEvent[]
  settings: MealAvailability[]
  /**
   * First IST calendar date from which future service slots can still count.
   * Obtain this date from the server/database; do not use a browser clock.
   */
  asOfDate: string
}

export interface SubscriptionLedgerSummary {
  consumedMeals: number
  pausedMeals: number
  remainingMeals: number | null
  endDate: string | null
  projectionAvailable: boolean
}

type SlotState =
  | 'STUDENT_PAUSED'
  | 'STUDENT_UNPAUSED'
  | 'OWNER_MARKED_SERVED'
  | 'OWNER_MARKED_NOT_SERVED'
  | 'DISPUTE_ADJUSTMENT'

const MEAL_ORDER: readonly MealType[] = ['breakfast', 'lunch', 'dinner']
const MAX_PROJECTION_DAYS = 3660

function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return { year, month, day }
}

function addDays(isoDate: string, days: number): string | null {
  const parts = parseIsoDate(isoDate)
  if (!parts) return null

  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return date.toISOString().slice(0, 10)
}

function isoWeekday(isoDate: string): number | null {
  const parts = parseIsoDate(isoDate)
  if (!parts) return null

  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
  return day === 0 ? 7 : day
}

function slotKey(mealDate: string, mealType: string): string {
  return mealDate + '|' + mealType
}

/**
 * Calculates ledger progress and projects the final service date without
 * persisting an end_date.
 *
 * Only the latest pause/unpause/served event linked to each SCHEDULED slot
 * determines that slot's current state. Paused slots remain part of the
 * unconsumed entitlement; future paused slots are skipped during projection,
 * while earlier pauses remain owed and therefore extend the future projection.
 *
 * OWNER_MARKED_NOT_SERVED means the mess failed to serve the meal: it is
 * credited back (never consumed) and its date is skipped during projection, so
 * the end date moves later. Student no-shows are not modelled.
 */
export function calculateSubscriptionLedgerSummary(
  input: SubscriptionLedgerInput
): SubscriptionLedgerSummary {
  const { subscription, settings, asOfDate } = input
  const entitledMeals = subscription.entitled_meals
  const selectedMeals = subscription.meal_types

  if (
    entitledMeals === null ||
    entitledMeals <= 0 ||
    selectedMeals === null ||
    selectedMeals.length === 0 ||
    !parseIsoDate(subscription.start_date) ||
    !parseIsoDate(asOfDate)
  ) {
    return {
      consumedMeals: 0,
      pausedMeals: 0,
      remainingMeals: null,
      endDate: null,
      projectionAvailable: false,
    }
  }

  if (selectedMeals.some((mealType) => !isMealType(mealType))) {
    return {
      consumedMeals: 0,
      pausedMeals: 0,
      remainingMeals: null,
      endDate: null,
      projectionAvailable: false,
    }
  }

  const subscriptionEvents = input.events
    .filter((event) => event.subscription_id === subscription.id)
    .sort((left, right) => left.event_no - right.event_no)

  const scheduledById = new Map<string, LedgerEvent>()
  for (const event of subscriptionEvents) {
    if (event.event_type === 'SCHEDULED') {
      scheduledById.set(event.id, event)
    }
  }

  const latestStateBySlotId = new Map<string, SlotState>()
  for (const event of subscriptionEvents) {
    if (!event.related_event_id || !scheduledById.has(event.related_event_id)) {
      continue
    }

    if (
      event.event_type === 'STUDENT_PAUSED' ||
      event.event_type === 'STUDENT_UNPAUSED' ||
      event.event_type === 'OWNER_MARKED_SERVED' ||
      event.event_type === 'OWNER_MARKED_NOT_SERVED' ||
      event.event_type === 'DISPUTE_ADJUSTMENT'
    ) {
      latestStateBySlotId.set(event.related_event_id, event.event_type)
    }
  }

  const pausedSlotIds = new Set<string>()
  const consumedSlotIds = new Set<string>()
  const notServedSlotIds = new Set<string>()

  latestStateBySlotId.forEach((state, scheduledId) => {
    if (state === 'STUDENT_PAUSED') pausedSlotIds.add(scheduledId)
    if (state === 'OWNER_MARKED_SERVED') consumedSlotIds.add(scheduledId)
    if (state === 'OWNER_MARKED_NOT_SERVED') notServedSlotIds.add(scheduledId)
  })

  const consumedMeals = Math.min(entitledMeals, consumedSlotIds.size)
  const pausedMeals = pausedSlotIds.size
  const remainingMeals = Math.max(0, entitledMeals - consumedMeals)

  if (remainingMeals === 0) {
    const servedDates = Array.from(consumedSlotIds)
      .map((id) => scheduledById.get(id)?.meal_date)
      .filter((date): date is string => typeof date === 'string')
      .sort()

    return {
      consumedMeals,
      pausedMeals,
      remainingMeals,
      endDate: servedDates.length > 0 ? servedDates[servedDates.length - 1] : null,
      projectionAvailable: true,
    }
  }

  const mealSettings = new Map<MealType, MealAvailability>()
  for (const setting of settings) {
    if (isMealType(setting.meal_type)) mealSettings.set(setting.meal_type, setting)
  }

  const orderedSelectedMeals = MEAL_ORDER.filter((mealType) =>
    selectedMeals.includes(mealType)
  )

  if (
    orderedSelectedMeals.length !== selectedMeals.length ||
    orderedSelectedMeals.some((mealType) => !mealSettings.has(mealType))
  ) {
    return {
      consumedMeals,
      pausedMeals,
      remainingMeals,
      endDate: null,
      projectionAvailable: false,
    }
  }

  const pausedSlotKeys = new Set<string>()
  const consumedSlotKeys = new Set<string>()
  const notServedSlotKeys = new Set<string>()

  pausedSlotIds.forEach((id) => {
    const scheduled = scheduledById.get(id)
    if (scheduled) pausedSlotKeys.add(slotKey(scheduled.meal_date, scheduled.meal_type))
  })

  consumedSlotIds.forEach((id) => {
    const scheduled = scheduledById.get(id)
    if (scheduled) consumedSlotKeys.add(slotKey(scheduled.meal_date, scheduled.meal_type))
  })

  notServedSlotIds.forEach((id) => {
    const scheduled = scheduledById.get(id)
    if (scheduled) notServedSlotKeys.add(slotKey(scheduled.meal_date, scheduled.meal_type))
  })

  const startDate =
    subscription.start_date > asOfDate ? subscription.start_date : asOfDate

  let slotsRemaining = remainingMeals

  for (let offset = 0; offset <= MAX_PROJECTION_DAYS; offset += 1) {
    const serviceDate = addDays(startDate, offset)
    if (!serviceDate) break

    const weekday = isoWeekday(serviceDate)
    if (weekday === null) break

    for (const mealType of orderedSelectedMeals) {
      const setting = mealSettings.get(mealType)
      if (!setting || !setting.is_available || !setting.available_days.includes(weekday)) {
        continue
      }

      const key = slotKey(serviceDate, mealType)
      if (pausedSlotKeys.has(key) || consumedSlotKeys.has(key) || notServedSlotKeys.has(key)) continue

      slotsRemaining -= 1
      if (slotsRemaining === 0) {
        return {
          consumedMeals,
          pausedMeals,
          remainingMeals,
          endDate: serviceDate,
          projectionAvailable: true,
        }
      }
    }
  }

  return {
    consumedMeals,
    pausedMeals,
    remainingMeals,
    endDate: null,
    projectionAvailable: false,
  }
}

/**
 * Convenience pure function for screens that only need the projected date.
 * Pass an IST-derived asOfDate obtained on the server.
 */
export function calculateDynamicEndDate(input: SubscriptionLedgerInput): string | null {
  return calculateSubscriptionLedgerSummary(input).endDate
}
