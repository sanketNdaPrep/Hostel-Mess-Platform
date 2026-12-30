import { describe, expect, it } from 'vitest'
import { addMonthsClamped, daysBetween, isValidIsoDate, lastDayOfMonths } from '@/lib/tracker/dates'

describe('isValidIsoDate', () => {
  it('accepts real dates and rejects impossible ones', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true)
    expect(isValidIsoDate('2028-02-29')).toBe(true)
    expect(isValidIsoDate('2027-02-29')).toBe(false)
    expect(isValidIsoDate('2026-13-01')).toBe(false)
    expect(isValidIsoDate('2026-1-5')).toBe(false)
    expect(isValidIsoDate('')).toBe(false)
  })
})

describe('daysBetween', () => {
  it('counts whole days in either direction', () => {
    expect(daysBetween('2026-12-01', '2026-12-30')).toBe(29)
    expect(daysBetween('2026-12-30', '2026-12-01')).toBe(-29)
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(daysBetween('2026-05-05', '2026-05-05')).toBe(0)
  })
})

describe('addMonthsClamped', () => {
  it('keeps the day of the month when it exists', () => {
    expect(addMonthsClamped('2026-12-15', 2)).toBe('2027-02-15')
    expect(addMonthsClamped('2026-12-01', 1)).toBe('2027-01-01')
  })

  it('clamps to the last day of a shorter month', () => {
    expect(addMonthsClamped('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonthsClamped('2026-08-31', 1)).toBe('2026-09-30')
  })

  it('crosses year boundaries', () => {
    expect(addMonthsClamped('2026-11-30', 3)).toBe('2027-02-28')
    expect(addMonthsClamped('2026-12-31', 12)).toBe('2027-12-31')
  })
})

describe('lastDayOfMonths', () => {
  it('ends a month-long plan the day before the same date next month', () => {
    expect(lastDayOfMonths('2026-12-01', 1)).toBe('2026-12-31')
    expect(lastDayOfMonths('2026-12-15', 2)).toBe('2027-02-14')
    expect(lastDayOfMonths('2027-01-31', 1)).toBe('2027-02-27')
  })
})
