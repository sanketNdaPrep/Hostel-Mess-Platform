import { describe, expect, it } from 'vitest'
import {
  countMessesJoined,
  disputeStatusLabel,
  formatIstDate,
  formatMemberSince,
  isConfirmedStatus,
  isDisputeOpen,
  isLiveStatus,
  mealTypesLabel,
  subscriptionStatusLabel,
  totalConfirmedPayments,
} from '@/lib/profile/student-profile'

describe('status labels', () => {
  it('covers every subscription status the database allows', () => {
    for (const status of ['pending', 'active', 'paused', 'ended', 'rejected', 'cancelled']) {
      expect(subscriptionStatusLabel(status).label).not.toBe('Status unknown')
    }
    expect(subscriptionStatusLabel('mystery').label).toBe('Status unknown')
    expect(subscriptionStatusLabel(null).tone).toBe('neutral')
  })

  it('covers every dispute status the database allows', () => {
    for (const status of ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED']) {
      expect(disputeStatusLabel(status).label).not.toBe('Status unknown')
    }
    expect(disputeStatusLabel('nope').label).toBe('Status unknown')
  })

  it('knows which disputes are still waiting', () => {
    expect(isDisputeOpen('OPEN')).toBe(true)
    expect(isDisputeOpen('UNDER_REVIEW')).toBe(true)
    expect(isDisputeOpen('RESOLVED')).toBe(false)
    expect(isDisputeOpen('REJECTED')).toBe(false)
    expect(isDisputeOpen(null)).toBe(false)
  })

  it('separates confirmed from unconfirmed plans', () => {
    expect(isConfirmedStatus('active')).toBe(true)
    expect(isConfirmedStatus('paused')).toBe(true)
    expect(isConfirmedStatus('ended')).toBe(true)
    expect(isConfirmedStatus('pending')).toBe(false)
    expect(isConfirmedStatus('rejected')).toBe(false)
    expect(isConfirmedStatus('cancelled')).toBe(false)
    expect(isLiveStatus('active')).toBe(true)
    expect(isLiveStatus('ended')).toBe(false)
  })
})

describe('totalConfirmedPayments', () => {
  it('adds only confirmed INR plans', () => {
    const result = totalConfirmedPayments([
      { status: 'active', price_minor: 350000, currency_code: 'INR' },
      { status: 'ended', price_minor: 120000, currency_code: null },
      { status: 'pending', price_minor: 999900, currency_code: 'INR' },
      { status: 'rejected', price_minor: 500000, currency_code: 'INR' },
      { status: 'cancelled', price_minor: 500000, currency_code: 'INR' },
    ])
    expect(result).toEqual({ totalMinor: 470000, confirmedCount: 2, skippedOtherCurrency: false })
  })

  it('treats a missing price as zero and flags another currency instead of adding it', () => {
    const result = totalConfirmedPayments([
      { status: 'active', price_minor: null, currency_code: 'INR' },
      { status: 'active', price_minor: 1000, currency_code: 'USD' },
    ])
    expect(result).toEqual({ totalMinor: 0, confirmedCount: 2, skippedOtherCurrency: true })
  })

  it('is zero for no subscriptions', () => {
    expect(totalConfirmedPayments([])).toEqual({ totalMinor: 0, confirmedCount: 0, skippedOtherCurrency: false })
  })
})

describe('countMessesJoined', () => {
  it('counts each mess once and only for confirmed plans', () => {
    expect(
      countMessesJoined([
        { status: 'active', mess_id: 'a' },
        { status: 'ended', mess_id: 'a' },
        { status: 'paused', mess_id: 'b' },
        { status: 'pending', mess_id: 'c' },
      ])
    ).toBe(2)
  })
})

describe('date and meal labels', () => {
  it('shows a UTC timestamp as the Indian calendar day', () => {
    // 20:00 UTC on 22 Dec is already 23 Dec in India.
    expect(formatIstDate('2026-12-22T20:00:00Z')).toBe('23 Dec 2026')
    expect(formatIstDate('not a date')).toBe('')
  })

  it('formats member-since as month and year', () => {
    expect(formatMemberSince('2026-12-22T20:00:00Z')).toBe('Dec 2026')
    expect(formatMemberSince(null)).toBeNull()
    expect(formatMemberSince('garbage')).toBeNull()
  })

  it('lists meal types in words and ignores unknown ones', () => {
    expect(mealTypesLabel(['breakfast', 'dinner'])).toBe('Breakfast, Dinner')
    expect(mealTypesLabel(['brunch'])).toBe('')
    expect(mealTypesLabel(null)).toBe('')
  })
})
