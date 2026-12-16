import { describe, expect, it } from 'vitest'
import { getListingState, parseListingGaps } from '@/lib/owner/listing-status'

describe('parseListingGaps', () => {
  it('keeps known keys in order', () => {
    expect(parseListingGaps(['address', 'plan'])).toEqual(['address', 'plan'])
  })

  it('drops unknown keys and non-strings', () => {
    expect(parseListingGaps(['address', 'bogus', 7, null])).toEqual(['address'])
  })

  it('returns an empty list when nothing is missing', () => {
    expect(parseListingGaps([])).toEqual([])
  })

  it('returns null when the answer is not a list (not the owner, or an error)', () => {
    expect(parseListingGaps(null)).toBeNull()
    expect(parseListingGaps('address')).toBeNull()
    expect(parseListingGaps(undefined)).toBeNull()
  })
})

describe('getListingState', () => {
  it('maps database statuses to what the owner sees', () => {
    expect(getListingState('approved', [])).toBe('live')
    expect(getListingState('pending', ['qr_code'])).toBe('setup_needed')
    expect(getListingState('suspended', [])).toBe('hidden_low_ratings')
    expect(getListingState('banned', [])).toBe('banned')
  })

  it('does not claim setup is needed when the checklist could not be read', () => {
    expect(getListingState('pending', null)).toBe('unknown')
    expect(getListingState(null, [])).toBe('unknown')
    expect(getListingState('weird', [])).toBe('unknown')
  })

  it('stays live for an approved mess even if the checklist is unavailable', () => {
    expect(getListingState('approved', null)).toBe('live')
  })
})
