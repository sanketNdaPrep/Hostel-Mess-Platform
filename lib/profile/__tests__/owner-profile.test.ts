import { describe, expect, it } from 'vitest'
import { messStatusLabel, ratingText, studentDisplayName, summarizeOwnerSubscriptions } from '@/lib/profile/owner-profile'

describe('messStatusLabel', () => {
  it('names every mess status in plain words', () => {
    for (const status of ['approved', 'pending', 'suspended', 'banned']) {
      expect(messStatusLabel(status).label).not.toBe('Status unknown')
    }
    expect(messStatusLabel('approved').tone).toBe('good')
    expect(messStatusLabel('suspended').tone).toBe('bad')
    expect(messStatusLabel(null).label).toBe('Status unknown')
    expect(messStatusLabel('weird').label).toBe('Status unknown')
  })
})

describe('studentDisplayName', () => {
  it('uses the name, tidied up', () => {
    expect(studentDisplayName('  Asha   Rao ', 'abcdef-123456')).toBe('Asha Rao')
  })

  it('falls back to the last six characters of the id', () => {
    expect(studentDisplayName(null, 'aaaa-bbbb-cc12ef')).toBe('Student · CC12EF')
    expect(studentDisplayName('   ', 'aaaa-bbbb-cc12ef')).toBe('Student · CC12EF')
  })
})

describe('summarizeOwnerSubscriptions', () => {
  const sub = (status: string, plan: string, price: number | null, currency: string | null = 'INR') => ({
    status, plan_name: plan, price_minor: price, currency_code: currency,
  })

  it('counts students, pending requests and confirmed payments separately', () => {
    const result = summarizeOwnerSubscriptions([
      sub('active', 'Monthly', 300000),
      sub('active', 'Monthly', 300000),
      sub('paused', 'Weekly', 70000),
      sub('ended', 'Monthly', 300000),
      sub('pending', 'Monthly', 300000),
      sub('rejected', 'Monthly', 300000),
      sub('cancelled', 'Weekly', 70000),
    ])
    expect(result.currentStudents).toBe(3)
    expect(result.pendingCount).toBe(1)
    expect(result.pendingTotalMinor).toBe(300000)
    expect(result.confirmedCount).toBe(4)
    expect(result.confirmedTotalMinor).toBe(970000)
    expect(result.skippedOtherCurrency).toBe(false)
  })

  it('groups current students by plan, biggest group first', () => {
    const result = summarizeOwnerSubscriptions([
      sub('active', 'Weekly', 70000),
      sub('active', 'Monthly', 300000),
      sub('active', 'Monthly', 300000),
      sub('ended', 'Gone', 100),
    ])
    expect(result.plans).toEqual([
      { planName: 'Monthly', students: 2, totalMinor: 600000 },
      { planName: 'Weekly', students: 1, totalMinor: 70000 },
    ])
  })

  it('treats a missing price as zero and flags another currency instead of adding it', () => {
    const result = summarizeOwnerSubscriptions([
      sub('active', 'A', null),
      sub('active', 'B', 5000, 'USD'),
      sub('pending', 'C', 5000, 'USD'),
    ])
    expect(result.confirmedTotalMinor).toBe(0)
    expect(result.pendingTotalMinor).toBe(0)
    expect(result.skippedOtherCurrency).toBe(true)
    expect(result.currentStudents).toBe(2)
  })

  it('is all zero for an empty mess', () => {
    expect(summarizeOwnerSubscriptions([])).toEqual({
      currentStudents: 0, pendingCount: 0, pendingTotalMinor: 0, confirmedCount: 0,
      confirmedTotalMinor: 0, skippedOtherCurrency: false, plans: [],
    })
  })
})

describe('ratingText', () => {
  it('writes the average and the review count', () => {
    expect(ratingText(4.25, 12)).toBe('4.3 from 12 reviews')
    expect(ratingText(5, 1)).toBe('5.0 from 1 review')
  })

  it('is null when there are no reviews', () => {
    expect(ratingText(null, 0)).toBeNull()
    expect(ratingText(4, 0)).toBeNull()
  })
})
