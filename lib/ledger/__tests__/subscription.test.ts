import { describe, expect, it } from 'vitest'
import {
  calculateDynamicEndDate,
  calculateSubscriptionLedgerSummary,
  type SubscriptionLedgerInput,
} from '@/lib/ledger/subscription'

type Event = SubscriptionLedgerInput['events'][number]
type Setting = SubscriptionLedgerInput['settings'][number]
type Subscription = SubscriptionLedgerInput['subscription']

const SUB_ID = 'sub-1'
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]

function setting(mealType: string, availableDays: number[] = EVERY_DAY, isAvailable = true): Setting {
  return { meal_type: mealType, available_days: availableDays, is_available: isAvailable }
}

const ALL_MEALS = [setting('breakfast'), setting('lunch'), setting('dinner')]

function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: SUB_ID,
    start_date: '2026-12-14',
    entitled_meals: 3,
    meal_types: ['lunch'],
    ...overrides,
  }
}

/** Builds an append-only event list with increasing event_no, like the database does. */
function ledger(subscriptionId = SUB_ID) {
  let eventNo = 0
  const events: Event[] = []
  const slotIds = new Map<string, string>()

  function push(
    type: string,
    mealDate: string,
    mealType: string,
    relatedEventId: string | null
  ): string {
    eventNo += 1
    const id = 'e' + eventNo
    events.push({
      event_no: eventNo,
      id,
      subscription_id: subscriptionId,
      meal_date: mealDate,
      meal_type: mealType,
      event_type: type,
      related_event_id: relatedEventId,
    })
    return id
  }

  return {
    events,
    schedule(mealDate: string, mealType = 'lunch') {
      const id = push('SCHEDULED', mealDate, mealType, null)
      slotIds.set(mealDate + '|' + mealType, id)
      return id
    },
    act(type: string, mealDate: string, mealType = 'lunch') {
      const slotId = slotIds.get(mealDate + '|' + mealType)
      if (!slotId) throw new Error('No scheduled slot for ' + mealDate + ' ' + mealType)
      return push(type, mealDate, mealType, slotId)
    },
  }
}

function summarize(
  sub: Subscription,
  events: Event[],
  asOfDate: string,
  settings: Setting[] = ALL_MEALS
) {
  return calculateSubscriptionLedgerSummary({ subscription: sub, events, settings, asOfDate })
}

describe('calculateSubscriptionLedgerSummary: projection basics', () => {
  it('projects the end date from start date and entitlement across selected meals', () => {
    const result = summarize(
      subscription({ entitled_meals: 6, meal_types: ['breakfast', 'lunch', 'dinner'] }),
      [],
      '2026-12-14'
    )
    // 3 meals a day, 6 meals: the 14th and the 15th.
    expect(result).toEqual({
      consumedMeals: 0,
      pausedMeals: 0,
      remainingMeals: 6,
      endDate: '2026-12-15',
      projectionAvailable: true,
    })
  })

  it('counts one meal per day for a single meal type', () => {
    const result = summarize(subscription({ entitled_meals: 30 }), [], '2026-12-14')
    expect(result.endDate).toBe('2027-01-12')
  })

  it('skips weekdays the meal is not available (lunch Monday to Friday only)', () => {
    const weekdaysOnly = [setting('lunch', [1, 2, 3, 4, 5])]
    // 2026-12-18 is a Friday: Fri 18, Mon 21, Tue 22.
    const result = summarize(
      subscription({ start_date: '2026-12-18', entitled_meals: 3 }),
      [],
      '2026-12-18',
      weekdaysOnly
    )
    expect(result.endDate).toBe('2026-12-22')
  })

  it('ignores meals switched off by the owner', () => {
    const result = summarize(
      subscription({ entitled_meals: 2, meal_types: ['lunch', 'dinner'] }),
      [],
      '2026-12-14',
      [setting('lunch'), setting('dinner', EVERY_DAY, false)]
    )
    // Only lunch counts: the 14th and the 15th.
    expect(result.endDate).toBe('2026-12-15')
  })

  it('starts counting at the subscription start date when it is in the future', () => {
    const result = summarize(
      subscription({ start_date: '2026-12-20', entitled_meals: 2 }),
      [],
      '2026-12-14'
    )
    expect(result.endDate).toBe('2026-12-21')
  })

  it('walks breakfast before lunch before dinner whatever order meal_types is stored in', () => {
    const base = subscription({ entitled_meals: 4, meal_types: ['dinner', 'breakfast'] })
    expect(summarize(base, [], '2026-12-14').endDate).toBe('2026-12-15')

    const l = ledger()
    l.schedule('2026-12-15', 'dinner')
    l.act('STUDENT_PAUSED', '2026-12-15', 'dinner')
    // Pausing the last dinner pushes the end a whole day later.
    expect(summarize(base, l.events, '2026-12-14').endDate).toBe('2026-12-16')
  })

  it('rolls across a year boundary', () => {
    const result = summarize(subscription({ start_date: '2026-12-29', entitled_meals: 5 }), [], '2026-12-29')
    expect(result.endDate).toBe('2027-01-02')
  })

  it('handles the 2028 leap day', () => {
    const result = summarize(subscription({ start_date: '2028-02-27', entitled_meals: 4 }), [], '2028-02-27')
    expect(result.endDate).toBe('2028-03-01')
  })

  it('exposes the same date through calculateDynamicEndDate', () => {
    const input: SubscriptionLedgerInput = {
      subscription: subscription({ entitled_meals: 5 }),
      events: [],
      settings: ALL_MEALS,
      asOfDate: '2026-12-14',
    }
    expect(calculateDynamicEndDate(input)).toBe(calculateSubscriptionLedgerSummary(input).endDate)
    expect(calculateDynamicEndDate(input)).toBe('2026-12-18')
  })
})

describe('calculateSubscriptionLedgerSummary: served meals', () => {
  it('reduces the remaining entitlement and counts consumption from the as-of date', () => {
    const l = ledger()
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      l.schedule(day)
      l.act('OWNER_MARKED_SERVED', day)
    }
    const result = summarize(subscription({ start_date: '2026-12-01', entitled_meals: 10 }), l.events, '2026-12-14')
    expect(result.consumedMeals).toBe(3)
    expect(result.remainingMeals).toBe(7)
    // 7 meals left, counted from today: the 14th to the 20th.
    expect(result.endDate).toBe('2026-12-20')
  })

  it('ends on the last served date once the entitlement is used up', () => {
    const l = ledger()
    for (const day of ['2026-12-01', '2026-12-02']) {
      l.schedule(day)
      l.act('OWNER_MARKED_SERVED', day)
    }
    const result = summarize(subscription({ start_date: '2026-12-01', entitled_meals: 2 }), l.events, '2026-12-14')
    expect(result).toEqual({
      consumedMeals: 2,
      pausedMeals: 0,
      remainingMeals: 0,
      endDate: '2026-12-02',
      projectionAvailable: true,
    })
  })

  it('never reports more consumed meals than the entitlement', () => {
    const l = ledger()
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
      l.schedule(day)
      l.act('OWNER_MARKED_SERVED', day)
    }
    const result = summarize(subscription({ start_date: '2026-12-01', entitled_meals: 2 }), l.events, '2026-12-14')
    expect(result.consumedMeals).toBe(2)
    expect(result.remainingMeals).toBe(0)
    expect(result.endDate).toBe('2026-12-03')
  })
})

describe('calculateSubscriptionLedgerSummary: pauses', () => {
  it('a paused future meal extends the end date by one slot', () => {
    const l = ledger()
    for (const day of ['2026-12-14', '2026-12-15', '2026-12-16']) l.schedule(day)
    expect(summarize(subscription(), l.events, '2026-12-14').endDate).toBe('2026-12-16')

    l.act('STUDENT_PAUSED', '2026-12-15')
    const paused = summarize(subscription(), l.events, '2026-12-14')
    expect(paused.pausedMeals).toBe(1)
    expect(paused.consumedMeals).toBe(0)
    expect(paused.remainingMeals).toBe(3)
    expect(paused.endDate).toBe('2026-12-17')
  })

  it('un-pausing restores the original end date', () => {
    const l = ledger()
    for (const day of ['2026-12-14', '2026-12-15', '2026-12-16']) l.schedule(day)
    l.act('STUDENT_PAUSED', '2026-12-15')
    l.act('STUDENT_UNPAUSED', '2026-12-15')
    const result = summarize(subscription(), l.events, '2026-12-14')
    expect(result.pausedMeals).toBe(0)
    expect(result.endDate).toBe('2026-12-16')
  })

  it('pausing the same meal twice only counts once', () => {
    const l = ledger()
    l.schedule('2026-12-15')
    l.act('STUDENT_PAUSED', '2026-12-15')
    l.act('STUDENT_UNPAUSED', '2026-12-15')
    l.act('STUDENT_PAUSED', '2026-12-15')
    const result = summarize(subscription(), l.events, '2026-12-14')
    expect(result.pausedMeals).toBe(1)
    expect(result.endDate).toBe('2026-12-17')
  })

  it('a paused meal that the owner then serves counts as consumed, not paused', () => {
    const l = ledger()
    l.schedule('2026-12-14')
    l.schedule('2026-12-15')
    l.act('OWNER_MARKED_SERVED', '2026-12-14')
    l.act('STUDENT_PAUSED', '2026-12-15')
    l.act('OWNER_MARKED_SERVED', '2026-12-15')
    l.act('DISPUTE_OPENED', '2026-12-15')
    const result = summarize(subscription({ start_date: '2026-12-14' }), l.events, '2026-12-16')
    expect(result.consumedMeals).toBe(2)
    expect(result.pausedMeals).toBe(0)
    expect(result.remainingMeals).toBe(1)
    expect(result.endDate).toBe('2026-12-16')
  })
})

describe('calculateSubscriptionLedgerSummary: disputes and not-served', () => {
  it('a dispute credit gives the meal back and moves the end date later', () => {
    const l = ledger()
    for (const day of ['2026-12-10', '2026-12-11', '2026-12-12']) {
      l.schedule(day)
      l.act('OWNER_MARKED_SERVED', day)
    }
    const sub = subscription({ start_date: '2026-12-10', entitled_meals: 3 })
    const before = summarize(sub, l.events, '2026-12-14')
    expect(before.remainingMeals).toBe(0)
    expect(before.endDate).toBe('2026-12-12')

    l.act('DISPUTE_ADJUSTMENT', '2026-12-12')
    const after = summarize(sub, l.events, '2026-12-14')
    expect(after.consumedMeals).toBe(2)
    expect(after.remainingMeals).toBe(1)
    expect(after.endDate).toBe('2026-12-14')
  })

  it('a not-served meal today is credited back and skipped in the projection', () => {
    const l = ledger()
    l.schedule('2026-12-14')
    const sub = subscription({ entitled_meals: 5 })
    expect(summarize(sub, l.events, '2026-12-14').endDate).toBe('2026-12-18')

    l.act('OWNER_MARKED_NOT_SERVED', '2026-12-14')
    const result = summarize(sub, l.events, '2026-12-14')
    expect(result.consumedMeals).toBe(0)
    expect(result.remainingMeals).toBe(5)
    expect(result.endDate).toBe('2026-12-19')
  })

  it('a not-served meal in the past is never consumed', () => {
    const l = ledger()
    l.schedule('2026-12-10')
    l.act('OWNER_MARKED_NOT_SERVED', '2026-12-10')
    const sub = subscription({ start_date: '2026-12-10', entitled_meals: 5 })
    const result = summarize(sub, l.events, '2026-12-14')
    expect(result.consumedMeals).toBe(0)
    expect(result.remainingMeals).toBe(5)
    expect(result.endDate).toBe('2026-12-18')

    l.schedule('2026-12-11')
    l.act('OWNER_MARKED_SERVED', '2026-12-11')
    expect(summarize(sub, l.events, '2026-12-14').endDate).toBe('2026-12-17')
  })
})

describe('calculateSubscriptionLedgerSummary: event handling', () => {
  it('ignores events of other subscriptions and events not linked to a scheduled slot', () => {
    const l = ledger()
    l.schedule('2026-12-14')
    const other = ledger('sub-2')
    other.schedule('2026-12-14')
    other.act('OWNER_MARKED_SERVED', '2026-12-14')

    const orphan: Event = {
      event_no: 900,
      id: 'orphan-event',
      subscription_id: SUB_ID,
      meal_date: '2026-12-14',
      meal_type: 'lunch',
      event_type: 'OWNER_MARKED_SERVED',
      related_event_id: null,
    }
    const unknownSlot: Event = { ...orphan, event_no: 901, id: 'bad-link', related_event_id: 'no-such-slot' }

    const result = summarize(subscription(), [...l.events, ...other.events, orphan, unknownSlot], '2026-12-14')
    expect(result.consumedMeals).toBe(0)
    expect(result.endDate).toBe('2026-12-16')
  })

  it('resolves the latest state by event_no even if rows arrive out of order', () => {
    const l = ledger()
    l.schedule('2026-12-15')
    l.act('STUDENT_PAUSED', '2026-12-15')
    l.act('STUDENT_UNPAUSED', '2026-12-15')
    const shuffled = [...l.events].reverse()
    const result = summarize(subscription(), shuffled, '2026-12-14')
    expect(result.pausedMeals).toBe(0)
    expect(result.endDate).toBe('2026-12-16')
  })

  it('an open dispute alone does not change a slot state', () => {
    const l = ledger()
    l.schedule('2026-12-12')
    l.act('OWNER_MARKED_SERVED', '2026-12-12')
    l.act('DISPUTE_OPENED', '2026-12-12')
    const result = summarize(subscription({ start_date: '2026-12-12' }), l.events, '2026-12-14')
    expect(result.consumedMeals).toBe(1)
  })
})

describe('calculateSubscriptionLedgerSummary: cases with no projection', () => {
  const unavailable = {
    consumedMeals: 0,
    pausedMeals: 0,
    remainingMeals: null,
    endDate: null,
    projectionAvailable: false,
  }

  it.each([
    ['missing entitlement', subscription({ entitled_meals: null })],
    ['zero entitlement', subscription({ entitled_meals: 0 })],
    ['no meal types', subscription({ meal_types: [] })],
    ['null meal types', subscription({ meal_types: null })],
    ['unknown meal type', subscription({ meal_types: ['brunch'] })],
    ['invalid start date', subscription({ start_date: 'not-a-date' })],
    ['impossible start date', subscription({ start_date: '2026-02-30' })],
  ])('returns an unavailable summary for %s', (_label, sub) => {
    expect(summarize(sub, [], '2026-12-14')).toEqual(unavailable)
  })

  it('returns an unavailable summary for an invalid as-of date', () => {
    expect(summarize(subscription(), [], '14/12/2026')).toEqual(unavailable)
  })

  it('keeps the ledger counts but gives no date when a selected meal has no settings', () => {
    const l = ledger()
    l.schedule('2026-12-12')
    l.act('OWNER_MARKED_SERVED', '2026-12-12')
    const result = summarize(
      subscription({ start_date: '2026-12-12', entitled_meals: 5, meal_types: ['lunch', 'dinner'] }),
      l.events,
      '2026-12-14',
      [setting('lunch')]
    )
    expect(result.consumedMeals).toBe(1)
    expect(result.remainingMeals).toBe(4)
    expect(result.endDate).toBeNull()
    expect(result.projectionAvailable).toBe(false)
  })

  it('gives no date when the meal is never available', () => {
    const result = summarize(subscription(), [], '2026-12-14', [setting('lunch', [])])
    expect(result.endDate).toBeNull()
    expect(result.projectionAvailable).toBe(false)
  })

  it('gives up instead of looping forever on an absurd entitlement', () => {
    const result = summarize(subscription({ entitled_meals: 100000 }), [], '2026-12-14')
    expect(result.endDate).toBeNull()
    expect(result.projectionAvailable).toBe(false)
  })
})
