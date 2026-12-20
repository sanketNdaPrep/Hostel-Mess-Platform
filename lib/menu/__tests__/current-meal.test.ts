import { describe, expect, it } from 'vitest'
import { pickMenuView, timeToMinutes, type MealTimeSetting, type WeeklyMenuEntry } from '@/lib/menu/current-meal'

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7]

function setting(mealType: string, start: string | null, end: string | null, days: number[] = ALL_DAYS, available = true): MealTimeSetting {
  return { meal_type: mealType, is_available: available, available_days: days, service_start_time: start, service_end_time: end }
}

const settings = [
  setting('breakfast', '07:30:00', '09:30:00'),
  setting('lunch', '12:30:00', '14:30:00'),
  setting('dinner', '19:30:00', '21:30:00'),
]

// 2026-12-21 is a Monday.
const at = (time: string, date = '2026-12-21') => ({ date, time })

describe('timeToMinutes', () => {
  it('reads HH:MM and HH:MM:SS and rejects anything else', () => {
    expect(timeToMinutes('07:30:00')).toBe(450)
    expect(timeToMinutes('7:05')).toBe(425)
    expect(timeToMinutes(null)).toBeNull()
    expect(timeToMinutes('24:00:00')).toBeNull()
    expect(timeToMinutes('noon')).toBeNull()
  })
})

describe('pickMenuView', () => {
  it('shows the meal being served right now', () => {
    expect(pickMenuView(settings, at('13:00:00'))).toEqual({ mealType: 'lunch', weekday: 1, date: '2026-12-21', moment: 'serving-now' })
  })

  it('includes the start minute and excludes the end minute', () => {
    expect(pickMenuView(settings, at('12:30:00'))?.moment).toBe('serving-now')
    expect(pickMenuView(settings, at('14:30:00'))).toMatchObject({ mealType: 'dinner', moment: 'later-today' })
  })

  it('shows the next meal today before a meal starts', () => {
    expect(pickMenuView(settings, at('10:00:00'))).toMatchObject({ mealType: 'lunch', moment: 'later-today' })
    expect(pickMenuView(settings, at('05:00:00'))).toMatchObject({ mealType: 'breakfast', moment: 'later-today' })
  })

  it('rolls to tomorrow\'s first meal after dinner and across the week boundary', () => {
    expect(pickMenuView(settings, at('22:00:00'))).toEqual({ mealType: 'breakfast', weekday: 2, date: '2026-12-22', moment: 'another-day' })
    expect(pickMenuView(settings, at('22:00:00', '2026-12-27'))).toMatchObject({ weekday: 1, date: '2026-12-28' })
  })

  it('skips meals not served on that weekday', () => {
    const weekdayLunch = [setting('lunch', '12:30:00', '14:30:00', [1, 2, 3, 4, 5]), setting('dinner', '19:30:00', '21:30:00', [6, 7])]
    // Friday 2026-12-25 at 15:00: lunch is over, dinner is only served at weekends.
    expect(pickMenuView(weekdayLunch, at('15:00:00', '2026-12-25'))).toMatchObject({ mealType: 'dinner', weekday: 6, moment: 'another-day' })
  })

  it('ignores meals marked unavailable, with no start time, or with an unknown type', () => {
    const odd = [setting('lunch', '12:30:00', '14:30:00', ALL_DAYS, false), setting('dinner', null, null), setting('snack', '16:00:00', '17:00:00')]
    expect(pickMenuView(odd, at('10:00:00'))).toBeNull()
    expect(pickMenuView([], at('10:00:00'))).toBeNull()
  })

  it('treats a meal with no usable end time as over once it starts', () => {
    const noEnd = [setting('lunch', '12:30:00', null), setting('dinner', '19:30:00', '21:30:00')]
    expect(pickMenuView(noEnd, at('12:45:00'))).toMatchObject({ mealType: 'dinner' })
    expect(pickMenuView(noEnd, at('12:00:00'))).toMatchObject({ mealType: 'lunch', moment: 'later-today' })
  })

  it('uses the IST date it is given, so late IST evening is still today', () => {
    expect(pickMenuView(settings, at('23:59:59'))).toMatchObject({ date: '2026-12-22' })
  })

  it('opens on a meal that has dishes when menu entries are given', () => {
    const menu: WeeklyMenuEntry[] = [
      { day_of_week: 1, meal_type: 'dinner', menu_items: ['Dal', 'Roti'], is_available: true },
      { day_of_week: 1, meal_type: 'lunch', menu_items: [], is_available: true },
    ]
    expect(pickMenuView(settings, at('13:00:00'), menu)).toMatchObject({ mealType: 'dinner', moment: 'later-today' })
  })

  it('falls back to the plain current meal when no meal in the week has a menu', () => {
    expect(pickMenuView(settings, at('13:00:00'), [])).toMatchObject({ mealType: 'lunch', moment: 'serving-now' })
  })

  it('does not count an entry marked unavailable as a menu', () => {
    const menu: WeeklyMenuEntry[] = [{ day_of_week: 1, meal_type: 'lunch', menu_items: ['Dal'], is_available: false }]
    expect(pickMenuView(settings, at('13:00:00'), menu)).toMatchObject({ mealType: 'lunch' })
  })

  it('rejects a malformed clock time', () => {
    expect(() => pickMenuView(settings, { date: '2026-12-21', time: 'later' })).toThrow(RangeError)
  })
})
