import { describe, expect, it } from 'vitest'
import { AWAY_REASON_MAX_LENGTH, isAwayReasonRequired, validateAwayEntry } from '@/lib/tracker/away-rules'

const context = { today: '2026-12-30', trackerStartDate: '2026-12-20' }

describe('isAwayReasonRequired', () => {
  it('is not needed for one meal today or in the past', () => {
    expect(isAwayReasonRequired({ fromDate: '2026-12-30', toDate: '2026-12-30', mealType: 'lunch' }, '2026-12-30')).toBe(false)
    expect(isAwayReasonRequired({ fromDate: '2026-12-27', toDate: '2026-12-27', mealType: 'dinner' }, '2026-12-30')).toBe(false)
  })

  it('is needed for a future date', () => {
    expect(isAwayReasonRequired({ fromDate: '2026-12-31', toDate: '2026-12-31', mealType: 'lunch' }, '2026-12-30')).toBe(true)
  })

  it('is needed for several days or for every meal on a day', () => {
    expect(isAwayReasonRequired({ fromDate: '2026-12-26', toDate: '2026-12-27', mealType: 'lunch' }, '2026-12-30')).toBe(true)
    expect(isAwayReasonRequired({ fromDate: '2026-12-27', toDate: '2026-12-27', mealType: null }, '2026-12-30')).toBe(true)
  })
})

describe('validateAwayEntry', () => {
  it('accepts one meal today without a reason', () => {
    expect(validateAwayEntry({ fromDate: '2026-12-30', toDate: '2026-12-30', mealType: 'lunch', reason: null }, context)).toEqual({ ok: true, reason: null })
  })

  it('accepts a forgotten past meal without a reason', () => {
    const result = validateAwayEntry({ fromDate: '2026-12-25', toDate: '2026-12-25', mealType: 'dinner', reason: '   ' }, context)
    expect(result).toEqual({ ok: true, reason: null })
  })

  it('refuses a future meal without a reason, and with a blank or too-short one', () => {
    for (const reason of [null, undefined, '', '   ', 'ab']) {
      const result = validateAwayEntry({ fromDate: '2027-01-02', toDate: '2027-01-02', mealType: 'lunch', reason }, context)
      expect(result.ok).toBe(false)
    }
  })

  it('accepts a bulk entry with a reason and trims it', () => {
    const result = validateAwayEntry({ fromDate: '2027-01-02', toDate: '2027-01-06', mealType: null, reason: '  Going home  ' }, context)
    expect(result).toEqual({ ok: true, reason: 'Going home' })
  })

  it('refuses a reason longer than the limit', () => {
    const result = validateAwayEntry(
      { fromDate: '2026-12-25', toDate: '2026-12-25', mealType: 'lunch', reason: 'x'.repeat(AWAY_REASON_MAX_LENGTH + 1) },
      context,
    )
    expect(result.ok).toBe(false)
  })

  it('refuses bad dates and ranges', () => {
    const base = { mealType: 'lunch' as const, reason: 'Trip home' }
    expect(validateAwayEntry({ ...base, fromDate: '2026-02-30', toDate: '2026-03-01' }, context).ok).toBe(false)
    expect(validateAwayEntry({ ...base, fromDate: '2026-12-28', toDate: '2026-12-26' }, context).ok).toBe(false)
    expect(validateAwayEntry({ ...base, fromDate: '2026-12-20', toDate: '2027-12-21' }, context).ok).toBe(false)
  })

  it('refuses days before the plan starts or more than 400 days ahead', () => {
    const base = { mealType: 'lunch' as const, reason: 'Trip home' }
    expect(validateAwayEntry({ ...base, fromDate: '2026-12-19', toDate: '2026-12-19' }, context).ok).toBe(false)
    expect(validateAwayEntry({ ...base, fromDate: '2028-03-01', toDate: '2028-03-01' }, context).ok).toBe(false)
    expect(validateAwayEntry({ ...base, fromDate: '2027-12-01', toDate: '2027-12-01' }, context).ok).toBe(true)
  })
})
