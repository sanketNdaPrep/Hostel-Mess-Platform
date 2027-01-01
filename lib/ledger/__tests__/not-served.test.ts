import { describe, expect, it } from 'vitest'
import {
  buildReportableMeals,
  messageForNotServedError,
  normalizeNotServedReason,
  notServedLastDay,
  notServedWindowClosesOn,
  type ReportEventInput,
} from '@/lib/ledger/not-served'

const SUB = 'sub-1'
const SETTINGS = [
  { meal_type: 'breakfast', cutoff_time: '06:00:00', service_end_time: '09:30:00' },
  { meal_type: 'lunch', cutoff_time: '10:00:00', service_end_time: null },
  { meal_type: 'dinner', cutoff_time: '17:00:00', service_end_time: '21:30:00' },
]

let counter = 0
function slot(date: string, meal: string): ReportEventInput {
  counter += 1
  return { id: 's-' + date + '-' + meal, event_no: counter, meal_date: date, meal_type: meal, event_type: 'SCHEDULED', related_event_id: null }
}
function follow(base: ReportEventInput, type: string): ReportEventInput {
  counter += 1
  return { id: 'f' + counter, event_no: counter, meal_date: base.meal_date, meal_type: base.meal_type, event_type: type, related_event_id: base.id }
}
function build(events: ReportEventInput[], date: string, time: string) {
  return buildReportableMeals({ subscriptionId: SUB, mealTypes: ['breakfast', 'lunch', 'dinner'], settings: SETTINGS, events, now: { date, time } })
}

describe('window dates', () => {
  it('closes at 00:00 IST on meal date + 3, so the last day is meal date + 2', () => {
    expect(notServedWindowClosesOn('2027-01-01')).toBe('2027-01-04')
    expect(notServedLastDay('2027-01-01')).toBe('2027-01-03')
    expect(notServedLastDay('2026-12-30')).toBe('2027-01-01')
  })
})

describe('buildReportableMeals', () => {
  it('offers a finished meal from yesterday', () => {
    const s = slot('2027-01-01', 'dinner')
    const result = build([s], '2027-01-02', '08:00:00')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ mealDate: '2027-01-01', mealType: 'dinner', state: 'can_report', lastDay: '2027-01-03' })
  })

  it("hides today's meal until the service end time has passed", () => {
    const s = slot('2027-01-02', 'dinner')
    expect(build([s], '2027-01-02', '21:29:59')).toHaveLength(0)
    expect(build([s], '2027-01-02', '21:30:00')).toHaveLength(1)
  })

  it('uses the cutoff time when the mess has no service end time', () => {
    const s = slot('2027-01-02', 'lunch')
    expect(build([s], '2027-01-02', '09:59:00')).toHaveLength(0)
    expect(build([s], '2027-01-02', '10:00:00')).toHaveLength(1)
  })

  it('stops offering a meal once its window has closed (meal date + 3 at 00:00 IST)', () => {
    const s = slot('2026-12-30', 'lunch')
    expect(build([s], '2027-01-01', '23:59:00')).toHaveLength(1)
    expect(build([s], '2027-01-02', '00:00:00')).toHaveLength(0)
  })

  it('skips meals that were never scheduled', () => {
    expect(build([], '2027-01-02', '12:00:00')).toHaveLength(0)
  })

  it('skips meals the student paused', () => {
    const s = slot('2027-01-01', 'lunch')
    expect(build([s, follow(s, 'STUDENT_PAUSED')], '2027-01-02', '12:00:00')).toHaveLength(0)
  })

  it('offers a paused meal that was resumed again', () => {
    const s = slot('2027-01-01', 'lunch')
    const events = [s, follow(s, 'STUDENT_PAUSED'), follow(s, 'STUDENT_UNPAUSED')]
    expect(build(events, '2027-01-02', '12:00:00')[0]?.state).toBe('can_report')
  })

  it('offers a meal the mess marked served (that is the main case)', () => {
    const s = slot('2027-01-01', 'lunch')
    expect(build([s, follow(s, 'OWNER_MARKED_SERVED')], '2027-01-02', '12:00:00')[0]?.state).toBe('can_report')
  })

  it('reads the LATEST event of the slot, not the first', () => {
    const s = slot('2027-01-01', 'lunch')
    const events = [s, follow(s, 'OWNER_MARKED_SERVED'), follow(s, 'DISPUTE_OPENED')]
    expect(build(events, '2027-01-02', '12:00:00')[0]?.state).toBe('reported')
  })

  it('shows the outcome of reviewed, credited and settled meals instead of a button', () => {
    const a = slot('2027-01-01', 'breakfast')
    const b = slot('2027-01-01', 'lunch')
    const c = slot('2027-01-01', 'dinner')
    const events = [a, follow(a, 'DISPUTE_ADJUSTMENT'), b, follow(b, 'OWNER_MARKED_NOT_SERVED'), c, follow(c, 'AUTO_SETTLED_CONSUMED')]
    const states = Object.fromEntries(build(events, '2027-01-02', '12:00:00').map((item) => [item.mealType, item.state]))
    expect(states).toEqual({ breakfast: 'resolved', lunch: 'credited', dinner: 'settled' })
  })

  it('lists the newest day first and dinner before lunch before breakfast within a day', () => {
    const events = [slot('2027-01-01', 'breakfast'), slot('2027-01-01', 'dinner'), slot('2027-01-02', 'breakfast')]
    const keys = build(events, '2027-01-02', '23:00:00').map((item) => item.key)
    expect(keys).toEqual(['2027-01-02|breakfast', '2027-01-01|dinner', '2027-01-01|breakfast'])
  })

  it('ignores meal types the subscription does not include', () => {
    const s = slot('2027-01-01', 'dinner')
    const result = buildReportableMeals({ subscriptionId: SUB, mealTypes: ['lunch'], settings: SETTINGS, events: [s], now: { date: '2027-01-02', time: '12:00:00' } })
    expect(result).toHaveLength(0)
  })
})

describe('normalizeNotServedReason', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeNotServedReason('  no   food \n came ')).toEqual({ valid: true, reason: 'no food came' })
  })
  it('refuses too short, too long and non-text', () => {
    expect(normalizeNotServedReason('ab').valid).toBe(false)
    expect(normalizeNotServedReason('x'.repeat(501)).valid).toBe(false)
    expect(normalizeNotServedReason('x'.repeat(500)).valid).toBe(true)
    expect(normalizeNotServedReason(null).valid).toBe(false)
  })
})

describe('messageForNotServedError', () => {
  it('words the known database errors and falls back politely', () => {
    expect(messageForNotServedError('NOT_SERVED_WINDOW_CLOSED')).toContain('48-hour')
    expect(messageForNotServedError('MEAL_NOT_OVER_YET')).toContain('not over')
    expect(messageForNotServedError('MEAL_WAS_PAUSED_BY_STUDENT')).toContain('paused')
    expect(messageForNotServedError('boom')).toContain('try again')
  })
})
