import { describe, expect, it } from 'vitest'
import {
  detailsCompleteness,
  EMPTY_PROFILE_DETAILS,
  formatPhone,
  normalizePhone,
  parseFullName,
  parseProfileDetails,
} from '@/lib/profile/details'

describe('normalizePhone', () => {
  it('ignores spaces, dashes, dots and brackets', () => {
    expect(normalizePhone('98765 43210')).toBe('9876543210')
    expect(normalizePhone('(98765)-43210')).toBe('9876543210')
    expect(normalizePhone('98765.43210')).toBe('9876543210')
  })
  it('keeps one leading plus', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('+919876543210')
  })
  it('refuses letters, a plus in the middle, and wrong lengths', () => {
    expect(normalizePhone('98765abc10')).toBeNull()
    expect(normalizePhone('98765+43210')).toBeNull()
    expect(normalizePhone('12345')).toBeNull()
    expect(normalizePhone('1'.repeat(16))).toBeNull()
    expect(normalizePhone('')).toBeNull()
  })
})

describe('formatPhone', () => {
  it('groups Indian numbers and leaves others alone', () => {
    expect(formatPhone('9876543210')).toBe('98765 43210')
    expect(formatPhone('+919876543210')).toBe('+91 98765 43210')
    expect(formatPhone('+4412345678901')).toBe('+4412345678901')
  })
})

describe('parseProfileDetails', () => {
  it('treats blank boxes as not set', () => {
    expect(parseProfileDetails({ phone: ' ', bio: '', hostel_name: '  ', city: '', area: '', food_preference: '' })).toEqual({
      ok: true,
      values: EMPTY_PROFILE_DETAILS,
    })
    expect(parseProfileDetails({})).toEqual({ ok: true, values: EMPTY_PROFILE_DETAILS })
  })

  it('cleans spacing and keeps real values', () => {
    const result = parseProfileDetails({
      phone: '98765 43210',
      bio: '  BSc   student.\n\n\n\nLikes   dal. ',
      hostel_name: '  Block  C   Hostel ',
      city: ' Ranchi ',
      area: 'Morabadi',
      food_preference: 'veg',
    })
    expect(result).toEqual({
      ok: true,
      values: {
        phone: '9876543210',
        bio: 'BSc student.\n\nLikes dal.',
        hostelName: 'Block C Hostel',
        city: 'Ranchi',
        area: 'Morabadi',
        foodPreference: 'veg',
      },
    })
  })

  it('names the box with the problem', () => {
    expect(parseProfileDetails({ phone: '123' })).toMatchObject({ ok: false, field: 'phone' })
    expect(parseProfileDetails({ bio: 'a'.repeat(301) })).toMatchObject({ ok: false, field: 'bio' })
    expect(parseProfileDetails({ hostel_name: 'A' })).toMatchObject({ ok: false, field: 'hostel_name' })
    expect(parseProfileDetails({ city: 'x'.repeat(61) })).toMatchObject({ ok: false, field: 'city' })
    expect(parseProfileDetails({ area: 'B' })).toMatchObject({ ok: false, field: 'area' })
    expect(parseProfileDetails({ food_preference: 'vegan_only' })).toMatchObject({ ok: false, field: 'food_preference' })
  })

  it('counts characters, not UTF-16 units, for the limits', () => {
    expect(parseProfileDetails({ bio: '🍛'.repeat(300) }).ok).toBe(true)
    expect(parseProfileDetails({ bio: '🍛'.repeat(301) }).ok).toBe(false)
  })
})

describe('detailsCompleteness', () => {
  it('counts the filled boxes', () => {
    expect(detailsCompleteness(EMPTY_PROFILE_DETAILS)).toEqual({ filled: 0, total: 6 })
    expect(detailsCompleteness({ ...EMPTY_PROFILE_DETAILS, city: 'Ranchi', phone: '9876543210' })).toEqual({ filled: 2, total: 6 })
  })
})

describe('parseFullName', () => {
  it('collapses spaces and trims', () => {
    expect(parseFullName('  Sanket   Kumar ')).toEqual({ ok: true, value: 'Sanket Kumar' })
  })
  it('needs 2 to 100 characters', () => {
    expect(parseFullName(' A ').ok).toBe(false)
    expect(parseFullName('').ok).toBe(false)
    expect(parseFullName('x'.repeat(101)).ok).toBe(false)
    expect(parseFullName('x'.repeat(100)).ok).toBe(true)
  })
})
