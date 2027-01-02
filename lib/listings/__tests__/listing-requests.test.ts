import { describe, expect, it } from 'vitest'
import {
  isRequestKind,
  isRequestStatus,
  messageForDecisionError,
  messageForListingRequestError,
  parseDecisionNote,
  parseListingRequest,
  requestStatusText,
} from '@/lib/listings/listing-requests'

describe('parseListingRequest', () => {
  const good = { kind: 'claim', details: 'I run this mess, call the listed number', phone: '98765 43210' }

  it('accepts a claim and cleans the phone', () => {
    expect(parseListingRequest(good)).toEqual({
      ok: true, kind: 'claim', details: 'I run this mess, call the listed number', phone: '9876543210',
    })
  })
  it('keeps a leading plus on the phone', () => {
    const result = parseListingRequest({ ...good, phone: '+91 98765-43210' })
    expect(result.ok && result.phone).toBe('+919876543210')
  })
  it('refuses an unknown kind', () => {
    expect(parseListingRequest({ ...good, kind: 'delete' })).toMatchObject({ ok: false, field: 'kind' })
  })
  it('refuses short or missing details', () => {
    expect(parseListingRequest({ ...good, details: 'too short' })).toMatchObject({ ok: false, field: 'details' })
    expect(parseListingRequest({ ...good, details: undefined })).toMatchObject({ ok: false, field: 'details' })
  })
  it('counts characters after collapsing spaces', () => {
    expect(parseListingRequest({ ...good, details: '   a   b   c   d   e   ' })).toMatchObject({ ok: false, field: 'details' })
  })
  it('refuses details over 500 characters', () => {
    expect(parseListingRequest({ ...good, details: 'x'.repeat(501) })).toMatchObject({ ok: false, field: 'details' })
    expect(parseListingRequest({ ...good, details: 'x'.repeat(500) }).ok).toBe(true)
  })
  it('refuses a phone that is not 10 to 15 digits', () => {
    expect(parseListingRequest({ ...good, phone: '12345' })).toMatchObject({ ok: false, field: 'phone' })
    expect(parseListingRequest({ ...good, phone: 'call me' })).toMatchObject({ ok: false, field: 'phone' })
    expect(parseListingRequest({ ...good, phone: null })).toMatchObject({ ok: false, field: 'phone' })
  })
})

describe('parseDecisionNote', () => {
  it('allows an empty note on approval', () => {
    expect(parseDecisionNote(true, '')).toEqual({ ok: true, note: null })
    expect(parseDecisionNote(true, undefined)).toEqual({ ok: true, note: null })
  })
  it('requires a reason on rejection', () => {
    expect(parseDecisionNote(false, '   ').ok).toBe(false)
  })
  it('checks the length either way', () => {
    expect(parseDecisionNote(true, 'ab').ok).toBe(false)
    expect(parseDecisionNote(false, 'x'.repeat(301)).ok).toBe(false)
    expect(parseDecisionNote(false, '  Could not reach   the number ')).toEqual({ ok: true, note: 'Could not reach the number' })
  })
})

describe('kinds, statuses and messages', () => {
  it('recognises the allowed values only', () => {
    expect(isRequestKind('claim')).toBe(true)
    expect(isRequestKind('removal')).toBe(true)
    expect(isRequestKind('other')).toBe(false)
    expect(isRequestStatus('pending')).toBe(true)
    expect(isRequestStatus('banned')).toBe(false)
  })
  it('explains each status in plain words', () => {
    expect(requestStatusText('claim', 'pending')).toMatch(/waiting/i)
    expect(requestStatusText('claim', 'approved')).toMatch(/yours/)
    expect(requestStatusText('removal', 'approved')).toMatch(/removed/)
    expect(requestStatusText('claim', 'rejected')).toBe('Not approved')
  })
  it('maps database errors to friendly text', () => {
    expect(messageForListingRequestError('REQUEST_ALREADY_PENDING')).toMatch(/already sent/)
    expect(messageForListingRequestError('TOO_MANY_PENDING_REQUESTS')).toMatch(/5 requests/)
    expect(messageForListingRequestError('something odd')).toMatch(/could not be sent/)
    expect(messageForDecisionError('REQUEST_NOT_PENDING')).toMatch(/already decided/)
    expect(messageForDecisionError('LISTING_NO_LONGER_UNCLAIMED')).toMatch(/already claimed/)
    expect(messageForDecisionError('boom')).toMatch(/could not be saved/)
  })
})
