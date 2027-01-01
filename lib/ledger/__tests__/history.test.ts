import { describe, expect, it } from 'vitest'
import { buildLedgerHistory, type HistoryEventInput } from '@/lib/ledger/history'

function event(eventNo: number, eventType: string): HistoryEventInput {
  return {
    id: 'e' + eventNo,
    event_no: eventNo,
    meal_date: '2026-12-22',
    meal_type: 'lunch',
    event_type: eventType,
    created_at: '2026-12-22T01:00:00Z',
  }
}

describe('buildLedgerHistory', () => {
  it('leaves out SCHEDULED bookkeeping events', () => {
    const items = buildLedgerHistory([event(1, 'SCHEDULED'), event(2, 'STUDENT_PAUSED')], 10)
    expect(items.map((item) => item.eventNo)).toEqual([2])
  })

  it('lists the newest entry first', () => {
    const items = buildLedgerHistory([event(1, 'STUDENT_PAUSED'), event(5, 'OWNER_MARKED_SERVED'), event(3, 'STUDENT_UNPAUSED')], 10)
    expect(items.map((item) => item.eventNo)).toEqual([5, 3, 1])
  })

  it('respects the limit and never returns a negative slice', () => {
    const events = [event(1, 'STUDENT_PAUSED'), event(2, 'STUDENT_UNPAUSED'), event(3, 'STUDENT_PAUSED')]
    expect(buildLedgerHistory(events, 2)).toHaveLength(2)
    expect(buildLedgerHistory(events, -4)).toHaveLength(0)
  })

  it('skips event types it does not know instead of guessing', () => {
    expect(buildLedgerHistory([event(1, 'SOMETHING_NEW')], 10)).toEqual([])
  })

  it('words an opened dispute and a not-served meal as needing attention', () => {
    const items = buildLedgerHistory([event(1, 'DISPUTE_OPENED'), event(2, 'OWNER_MARKED_NOT_SERVED')], 10)
    expect(items.every((item) => item.tone === 'disputed')).toBe(true)
  })

  it('does not change the input array', () => {
    const events = [event(2, 'STUDENT_PAUSED'), event(1, 'STUDENT_UNPAUSED')]
    buildLedgerHistory(events, 10)
    expect(events.map((e) => e.event_no)).toEqual([2, 1])
  })

  it('words the automatic "counted as eaten" entry', () => {
    const items = buildLedgerHistory([event(2, 'AUTO_SETTLED_CONSUMED')], 10)
    expect(items[0]?.tag).toBe('Counted as eaten')
    expect(items[0]?.tone).toBe('neutral')
  })
})
