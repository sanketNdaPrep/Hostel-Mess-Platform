import { describe, expect, it } from 'vitest'
import { getMessTrust } from '@/lib/discovery/trust'

describe('getMessTrust', () => {
  it('labels a mess without reviews as new', () => {
    expect(getMessTrust({ reviewCount: 0, averageRating: null })).toBe('new')
  })

  it('treats a bad review count as new instead of guessing', () => {
    expect(getMessTrust({ reviewCount: Number.NaN, averageRating: 5 })).toBe('new')
    expect(getMessTrust({ reviewCount: -1, averageRating: 5 })).toBe('new')
  })

  it('labels a mess with few reviews as rated, however high they are', () => {
    expect(getMessTrust({ reviewCount: 3, averageRating: 5 })).toBe('rated')
    expect(getMessTrust({ reviewCount: 9, averageRating: 4.9 })).toBe('rated')
  })

  it('needs ten reviews and 4.0 or better to be verified', () => {
    expect(getMessTrust({ reviewCount: 10, averageRating: 4.0 })).toBe('verified')
    expect(getMessTrust({ reviewCount: 250, averageRating: 4.6 })).toBe('verified')
    expect(getMessTrust({ reviewCount: 10, averageRating: 3.9 })).toBe('rated')
  })

  it('never verifies without an average', () => {
    expect(getMessTrust({ reviewCount: 20, averageRating: null })).toBe('rated')
  })
})
