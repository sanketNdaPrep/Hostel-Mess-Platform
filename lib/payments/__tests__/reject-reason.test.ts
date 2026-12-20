import { describe, expect, it } from 'vitest'
import {
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
  normalizeRejectionReason,
} from '../reject-reason'

describe('normalizeRejectionReason', () => {
  it('accepts a normal reason and trims it', () => {
    expect(normalizeRejectionReason('  Payment not received  ')).toEqual({ valid: true, reason: 'Payment not received' })
  })

  it('collapses repeated spaces and line breaks into single spaces', () => {
    expect(normalizeRejectionReason('Wrong\n\n amount   paid')).toEqual({ valid: true, reason: 'Wrong amount paid' })
  })

  it('rejects text that is too short, including only whitespace', () => {
    expect(normalizeRejectionReason('ab').valid).toBe(false)
    expect(normalizeRejectionReason('     ').valid).toBe(false)
    expect(normalizeRejectionReason('').valid).toBe(false)
  })

  it('accepts the exact minimum and maximum lengths', () => {
    expect(normalizeRejectionReason('a'.repeat(REJECTION_REASON_MIN_LENGTH)).valid).toBe(true)
    expect(normalizeRejectionReason('a'.repeat(REJECTION_REASON_MAX_LENGTH)).valid).toBe(true)
  })

  it('rejects text longer than the maximum', () => {
    expect(normalizeRejectionReason('a'.repeat(REJECTION_REASON_MAX_LENGTH + 1)).valid).toBe(false)
  })

  it('rejects values that are not strings', () => {
    expect(normalizeRejectionReason(undefined).valid).toBe(false)
    expect(normalizeRejectionReason(42).valid).toBe(false)
    expect(normalizeRejectionReason(null).valid).toBe(false)
  })
})
