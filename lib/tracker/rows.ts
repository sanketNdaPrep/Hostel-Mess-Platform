import type { Tables } from '@/types/database'
import type { MealType, TrackerAway, TrackerInput, TrackerPlanUnit, TrackerSlot } from '@/lib/tracker/types'

export type TrackerRow = Pick<
  Tables<'personal_trackers'>,
  'id' | 'mess_id' | 'mess_name' | 'service_type' | 'start_date' | 'plan_unit' | 'plan_quantity' | 'skips_extend_plan' | 'price_paid_minor' | 'status'
>
export type TrackerSlotRow = Pick<Tables<'personal_tracker_slots'>, 'tracker_id' | 'weekday' | 'meal_type'>
export type TrackerAwayRow = Pick<Tables<'personal_tracker_away'>, 'id' | 'tracker_id' | 'from_date' | 'to_date' | 'meal_type' | 'reason'>

export function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

function isPlanUnit(value: string): value is TrackerPlanUnit {
  return value === 'meals' || value === 'days' || value === 'months'
}

/** Turns database rows into the calculator's input. Rows with unknown values are dropped, never guessed. Returns null for an unknown plan unit. */
export function buildTrackerInput(
  tracker: TrackerRow,
  slotRows: TrackerSlotRow[],
  awayRows: TrackerAwayRow[],
  today: string,
): TrackerInput | null {
  if (!isPlanUnit(tracker.plan_unit)) return null

  const slots: TrackerSlot[] = []
  for (const row of slotRows) {
    if (row.tracker_id === tracker.id && isMealType(row.meal_type)) slots.push({ weekday: row.weekday, mealType: row.meal_type })
  }

  const away: TrackerAway[] = []
  for (const row of awayRows) {
    if (row.tracker_id !== tracker.id) continue
    if (row.meal_type !== null && !isMealType(row.meal_type)) continue
    away.push({ id: row.id, fromDate: row.from_date, toDate: row.to_date, mealType: row.meal_type, reason: row.reason })
  }

  return {
    plan: {
      startDate: tracker.start_date,
      planUnit: tracker.plan_unit,
      planQuantity: tracker.plan_quantity,
      skipsExtendPlan: tracker.skips_extend_plan,
      pricePaidMinor: tracker.price_paid_minor,
    },
    slots,
    away,
    today,
  }
}
