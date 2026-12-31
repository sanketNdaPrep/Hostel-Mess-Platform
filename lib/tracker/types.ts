import type { MealType } from '@/lib/ledger/subscription'

export type { MealType }

/** How the student's plan is counted: a number of meals, of calendar days, or of calendar months. */
export type TrackerPlanUnit = 'meals' | 'days' | 'months'

export interface TrackerPlan {
  /** First day of the plan, `YYYY-MM-DD`. */
  startDate: string
  planUnit: TrackerPlanUnit
  planQuantity: number
  /**
   * true: a skipped meal or day is given back, so the end date moves later.
   * false: skipped meals are lost and the end date stays where it was.
   */
  skipsExtendPlan: boolean
  /** What the student paid, in paise. Optional. */
  pricePaidMinor: number | null
}

/** One meal the student takes: weekday 1 = Monday … 7 = Sunday. */
export interface TrackerSlot {
  weekday: number
  mealType: MealType
}

/** One "I'll be away" entry. `mealType` null means every meal on those days. */
export interface TrackerAway {
  /** The database row id (present for saved entries, absent in tests and drafts). Never used by the maths. */
  id?: string
  fromDate: string
  toDate: string
  mealType: MealType | null
  reason: string | null
}

export interface TrackerInput {
  plan: TrackerPlan
  slots: TrackerSlot[]
  away: TrackerAway[]
  /** Today's IST date, `YYYY-MM-DD`, from the server. Never use a browser clock. */
  today: string
}

export type TrackerPhase = 'not_started' | 'running' | 'finished'

export interface TrackerSummary {
  /** False when the plan has no meals, a bad date, or cannot finish within about ten years. */
  projectionAvailable: boolean
  phase: TrackerPhase | null
  /** Meals before today that were not marked away (assumed eaten, not verified by the mess). */
  eatenMeals: number
  /** Meals marked away inside the plan. */
  skippedMeals: number
  /** Of the skipped meals, those today or later. */
  skippedUpcomingMeals: number
  /** Meals today or later that are still in the plan and not marked away. */
  leftMeals: number | null
  /** Meals the plan holds with nothing skipped. */
  mealsBought: number | null
  /** Calculated, never stored. */
  endDate: string | null
  /** The end date if no meal had been skipped. */
  originalEndDate: string | null
  /** How many calendar days skipping moved the end date (0 when skipped meals are lost). */
  extendedByDays: number
  /** Calendar days from today to the end date, today included; 0 once finished. */
  daysLeft: number | null
  costPerMealMinor: number | null
  eatenValueMinor: number | null
  skippedValueMinor: number | null
}

export type CalendarMealState = 'eaten' | 'today' | 'upcoming' | 'away' | 'before' | 'after'

export interface CalendarMeal {
  mealType: MealType
  state: CalendarMealState
  /** Why the student was away, when they said. */
  reason: string | null
}

export interface CalendarDay {
  date: string
  weekday: number
  isToday: boolean
  meals: CalendarMeal[]
  /** Every meal that day is away (and there is at least one). */
  isFullyAway: boolean
}
