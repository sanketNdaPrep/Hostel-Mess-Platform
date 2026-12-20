import { describe, expect, it } from 'vitest'
import { formatClockTime } from '@/lib/discovery/format'

describe('formatClockTime', () => {
  it('formats morning, noon, afternoon and midnight', () => {
    expect(formatClockTime('07:30:00')).toBe('7:30 am')
    expect(formatClockTime('12:00:00')).toBe('12:00 pm')
    expect(formatClockTime('14:05')).toBe('2:05 pm')
    expect(formatClockTime('00:15:00')).toBe('12:15 am')
  })

  it('returns null for missing or malformed values', () => {
    expect(formatClockTime(null)).toBeNull()
    expect(formatClockTime('25:00:00')).toBeNull()
    expect(formatClockTime('lunch')).toBeNull()
  })
})
