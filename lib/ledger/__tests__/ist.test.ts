import { describe, expect, it } from 'vitest'
import { getIstDate, getIstDateTime } from '@/lib/ledger/ist'

describe('getIstDateTime', () => {
  it('rolls to the next IST day at 18:30:00 UTC', () => {
    expect(getIstDateTime(new Date('2026-12-14T18:29:59Z'))).toEqual({ date: '2026-12-14', time: '23:59:59' })
    expect(getIstDateTime(new Date('2026-12-14T18:30:00Z'))).toEqual({ date: '2026-12-15', time: '00:00:00' })
  })

  it('uses 00:00:00, never 24:00:00, at IST midnight', () => {
    expect(getIstDateTime(new Date('2026-06-30T18:30:00Z')).time).toBe('00:00:00')
  })

  it('is already the same calendar date at UTC midnight (05:30 IST)', () => {
    expect(getIstDateTime(new Date('2026-12-15T00:00:00Z'))).toEqual({ date: '2026-12-15', time: '05:30:00' })
  })

  it('crosses a year boundary', () => {
    expect(getIstDate(new Date('2026-12-31T18:29:59Z'))).toBe('2026-12-31')
    expect(getIstDate(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01')
  })

  it('handles leap day 2028', () => {
    expect(getIstDate(new Date('2028-02-28T18:30:00Z'))).toBe('2028-02-29')
    expect(getIstDate(new Date('2028-02-29T18:30:00Z'))).toBe('2028-03-01')
  })

  it('has no daylight saving shift across the year', () => {
    expect(getIstDateTime(new Date('2026-01-15T12:00:00Z')).time).toBe('17:30:00')
    expect(getIstDateTime(new Date('2026-07-15T12:00:00Z')).time).toBe('17:30:00')
  })
})
