import { describe, expect, it } from 'vitest'
import { formatListedRating, parseDirectoryPhones, usefulDirectoryText } from '../listing-info'

describe('parseDirectoryPhones', () => {
  it('reads one or several stored numbers', () => {
    expect(parseDirectoryPhones('+91 70913 23220')).toEqual([{ display: '+91 70913 23220', tel: '+917091323220' }])
    expect(parseDirectoryPhones('+91 92295 65631 / +91 90064 32126').map((phone) => phone.tel)).toEqual([
      '+919229565631',
      '+919006432126',
    ])
  })

  it('accepts raw digits, a leading 0 and a leading 91', () => {
    expect(parseDirectoryPhones('09876543210')[0]?.tel).toBe('+919876543210')
    expect(parseDirectoryPhones('919876543210')[0]?.display).toBe('+91 98765 43210')
  })

  it('drops anything that is not a mobile number and removes duplicates', () => {
    expect(parseDirectoryPhones('call us')).toEqual([])
    expect(parseDirectoryPhones('+91 12345 67890')).toEqual([])
    expect(parseDirectoryPhones('+91 98765 43210 / 98765 43210')).toHaveLength(1)
    expect(parseDirectoryPhones('tel:+919876543210;javascript:alert(1)')).toEqual([])
    expect(parseDirectoryPhones(null)).toEqual([])
  })
})

describe('formatListedRating', () => {
  it('formats score and review count', () => {
    expect(formatListedRating('4.5', 1270)).toEqual({ score: '4.5', reviews: '1,270 reviews' })
    expect(formatListedRating(5, 1)).toEqual({ score: '5.0', reviews: '1 review' })
  })

  it('handles a missing count', () => {
    expect(formatListedRating(3.9, null)).toEqual({ score: '3.9', reviews: null })
    expect(formatListedRating(3.9, 0)).toEqual({ score: '3.9', reviews: null })
  })

  it('rejects missing or impossible ratings', () => {
    expect(formatListedRating(null, 10)).toBeNull()
    expect(formatListedRating('', 10)).toBeNull()
    expect(formatListedRating(0, 10)).toBeNull()
    expect(formatListedRating(7, 10)).toBeNull()
    expect(formatListedRating('abc', 10)).toBeNull()
  })
})

describe('usefulDirectoryText', () => {
  it('hides placeholders', () => {
    expect(usefulDirectoryText('Not published online (call to confirm).')).toBeNull()
    expect(usefulDirectoryText('   ')).toBeNull()
    expect(usefulDirectoryText(null)).toBeNull()
    expect(usefulDirectoryText(' Mon–Sun: 9 AM – 9 PM ')).toBe('Mon–Sun: 9 AM – 9 PM')
  })
})
