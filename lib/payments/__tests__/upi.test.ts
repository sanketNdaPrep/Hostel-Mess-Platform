import { describe, expect, it } from 'vitest'
import { buildUpiPaymentUrl, isValidUpiId } from '@/lib/payments/upi'

const base = { upiId: 'sharma.mess@okhdfcbank', payeeName: 'Sharma Mess', amountMinor: 350000, currencyCode: 'INR', note: 'Lunch plan' }

describe('isValidUpiId', () => {
  it('accepts normal ids and rejects malformed ones', () => {
    expect(isValidUpiId('sharma.mess@okhdfcbank')).toBe(true)
    expect(isValidUpiId('9876543210@ybl')).toBe(true)
    expect(isValidUpiId('not a upi')).toBe(false)
    expect(isValidUpiId('a@')).toBe(false)
    expect(isValidUpiId('')).toBe(false)
    expect(isValidUpiId(null)).toBe(false)
  })
})

describe('buildUpiPaymentUrl', () => {
  it('builds a pay link with the exact amount in rupees', () => {
    const url = new URL(buildUpiPaymentUrl(base) ?? '')
    expect(url.protocol).toBe('upi:')
    expect(url.searchParams.get('pa')).toBe('sharma.mess@okhdfcbank')
    expect(url.searchParams.get('pn')).toBe('Sharma Mess')
    expect(url.searchParams.get('am')).toBe('3500.00')
    expect(url.searchParams.get('cu')).toBe('INR')
    expect(url.searchParams.get('tn')).toBe('Lunch plan')
  })

  it('keeps paise', () => {
    expect(new URL(buildUpiPaymentUrl({ ...base, amountMinor: 12050 }) ?? '').searchParams.get('am')).toBe('120.50')
  })

  it('cannot be used to inject extra parameters through the names', () => {
    const url = new URL(buildUpiPaymentUrl({ ...base, payeeName: 'Raj & Sons&am=1', note: 'x&pa=evil@bank' }) ?? '')
    expect(url.searchParams.getAll('pa')).toEqual(['sharma.mess@okhdfcbank'])
    expect(url.searchParams.getAll('am')).toEqual(['3500.00'])
    expect(url.searchParams.get('pn')).toBe('Raj & Sons&am=1')
  })

  it('returns null instead of a wrong link', () => {
    expect(buildUpiPaymentUrl({ ...base, upiId: 'bad id' })).toBeNull()
    expect(buildUpiPaymentUrl({ ...base, upiId: null })).toBeNull()
    expect(buildUpiPaymentUrl({ ...base, currencyCode: 'USD' })).toBeNull()
    expect(buildUpiPaymentUrl({ ...base, amountMinor: 0 })).toBeNull()
    expect(buildUpiPaymentUrl({ ...base, amountMinor: 10.5 })).toBeNull()
  })

  it('shortens long names and notes', () => {
    const url = new URL(buildUpiPaymentUrl({ ...base, payeeName: 'N'.repeat(80), note: 'T'.repeat(80) }) ?? '')
    expect(url.searchParams.get('pn')).toHaveLength(50)
    expect(url.searchParams.get('tn')).toHaveLength(50)
  })
})
