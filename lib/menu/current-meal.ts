import { addDaysToIstDate, isoWeekdayOfIstDate, type IstDateTime } from '@/lib/ledger/ist'

export type MenuMealType = 'breakfast' | 'lunch' | 'dinner'

export const MENU_MEAL_ORDER: readonly MenuMealType[] = ['breakfast', 'lunch', 'dinner']

/** The columns of `mess_meal_settings` this logic needs. */
export interface MealTimeSetting {
  meal_type: string
  is_available: boolean
  available_days: readonly number[]
  service_start_time: string | null
  service_end_time: string | null
}

/** The columns of `mess_weekly_menu` this logic needs. */
export interface WeeklyMenuEntry {
  day_of_week: number
  meal_type: string
  menu_items: readonly string[]
  is_available: boolean
}

export type MealMoment = 'serving-now' | 'later-today' | 'another-day'

export interface MenuView {
  mealType: MenuMealType
  /** ISO weekday, 1 = Monday … 7 = Sunday. */
  weekday: number
  /** Calendar date in IST, `YYYY-MM-DD`. */
  date: string
  moment: MealMoment
}

const LOOK_AHEAD_DAYS = 7

function isMenuMealType(value: string): value is MenuMealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

/** "HH:MM" or "HH:MM:SS" to minutes after midnight, or null when the text is not a time. */
export function timeToMinutes(value: string | null): number | null {
  if (!value) return null
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

interface Candidate {
  mealType: MenuMealType
  start: number
  /** Minute the service ends; equals `start` when the owner set no usable end time (never "serving now"). */
  end: number
}

function candidatesForWeekday(settings: readonly MealTimeSetting[], weekday: number): Candidate[] {
  const found: Candidate[] = []
  for (const setting of settings) {
    if (!isMenuMealType(setting.meal_type)) continue
    if (!setting.is_available || !setting.available_days.includes(weekday)) continue
    const start = timeToMinutes(setting.service_start_time)
    if (start === null) continue
    const rawEnd = timeToMinutes(setting.service_end_time)
    found.push({ mealType: setting.meal_type, start, end: rawEnd !== null && rawEnd > start ? rawEnd : start })
  }
  return found.sort((a, b) => a.start - b.start)
}

function hasMenu(menu: readonly WeeklyMenuEntry[], weekday: number, mealType: MenuMealType): boolean {
  return menu.some(
    (entry) =>
      entry.day_of_week === weekday &&
      entry.meal_type === mealType &&
      entry.is_available &&
      entry.menu_items.length > 0
  )
}

/**
 * The meal a student should see first: the one being served right now, otherwise the next one
 * (later today, then the following days). Returns null when the mess has no meal with a service time.
 *
 * When `menu` is given, meals with nothing listed for that day are skipped so the menu never opens on
 * an empty tab while a later meal has dishes; if no meal in the next week has a menu, the plain
 * "current meal" is returned instead (the screen then shows its empty state).
 *
 * `now` must come from `getIstDateTime()` on the server so the answer never depends on a phone's clock.
 */
export function pickMenuView(
  settings: readonly MealTimeSetting[],
  now: IstDateTime,
  menu?: readonly WeeklyMenuEntry[]
): MenuView | null {
  const nowMinutes = timeToMinutes(now.time)
  if (nowMinutes === null) throw new RangeError('now.time must be a time such as 13:05:00.')

  let firstAny: MenuView | null = null
  for (let offset = 0; offset <= LOOK_AHEAD_DAYS; offset += 1) {
    const date = addDaysToIstDate(now.date, offset)
    const weekday = isoWeekdayOfIstDate(date)
    for (const candidate of candidatesForWeekday(settings, weekday)) {
      if (offset === 0 && candidate.end <= nowMinutes) continue // already finished today
      const serving = offset === 0 && candidate.start <= nowMinutes
      const view: MenuView = {
        mealType: candidate.mealType,
        weekday,
        date,
        moment: serving ? 'serving-now' : offset === 0 ? 'later-today' : 'another-day',
      }
      if (!firstAny) firstAny = view
      if (!menu || hasMenu(menu, weekday, candidate.mealType)) return view
    }
  }
  return firstAny
}
