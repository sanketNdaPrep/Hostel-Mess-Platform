import { describe, expect, it } from 'vitest'
import { parseAwayForm, type RawAwayForm } from '@/lib/tracker/away-form'

const context = { today: '2026-12-31', trackerStartDate: '2026-12-14' }
const meals = ['lunch' as const, 'dinner' as const]

function raw(overrides: Partial<RawAwayForm> = {}): RawAwayForm {
  return { fromDate: '2026-12-31', toDate: '', meal: 'lunch', reason: '', ...overrides }
}

describe('parseAwayForm', () => {
  it('accepts one meal today with no reason and treats an empty last day as the same day', () => {
    expect(parseAwayForm(raw(), meals, context)).toEqual({
      ok: true,
      value: { fromDate: '2026-12-31', toDate: '2026-12-31', mealType: 'lunch', reason: null },
    })
  })

  it('accepts a forgotten meal in the past without a reason', () => {
    const result = parseAwayForm(raw({ fromDate: '2026-12-20', meal: 'dinner' }), meals, context)
    expect(result.ok).toBe(true)
  })

  it('needs a reason for a future day, for several days and for all meals', () => {
    expect(parseAwayForm(raw({ fromDate: '2027-01-02' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ fromDate: '2026-12-20', toDate: '2026-12-22' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ fromDate: '2026-12-20', meal: 'all' }), meals, context).ok).toBe(false)
  })

  it('accepts those with a reason, trimmed, and maps all meals to null', () => {
    const result = parseAwayForm(raw({ fromDate: '2027-01-02', toDate: '2027-01-05', meal: 'all', reason: '  Going home  ' }), meals, context)
    expect(result).toEqual({
      ok: true,
      value: { fromDate: '2027-01-02', toDate: '2027-01-05', mealType: null, reason: 'Going home' },
    })
  })

  it('refuses a meal the tracker does not have, or an unknown choice', () => {
    expect(parseAwayForm(raw({ meal: 'breakfast' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ meal: 'snack' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ meal: '' }), meals, context).ok).toBe(false)
  })

  it('refuses days before the plan started and impossible dates', () => {
    expect(parseAwayForm(raw({ fromDate: '2026-12-13' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ fromDate: '2026-02-30' }), meals, context).ok).toBe(false)
    expect(parseAwayForm(raw({ fromDate: '' }), meals, context).ok).toBe(false)
  })
})
