import { describe, expect, it } from 'vitest'
import { CHANGE_PASSWORD_MESSAGES, passwordStrength, validateChangePassword } from '@/lib/auth/change-password'

describe('validateChangePassword', () => {
  it('needs the current password first', () => {
    expect(validateChangePassword('', 'NewPass123', 'NewPass123')).toBe('missing_current')
  })
  it('maps the new-password problems', () => {
    expect(validateChangePassword('old', 'short', 'short')).toBe('weak_password')
    expect(validateChangePassword('old', 'a'.repeat(73), 'a'.repeat(73))).toBe('too_long')
    expect(validateChangePassword('old', 'NewPass123', 'NewPass124')).toBe('mismatch')
  })
  it('refuses a new password equal to the current one', () => {
    expect(validateChangePassword('SamePass123', 'SamePass123', 'SamePass123')).toBe('same_password')
  })
  it('accepts a good change', () => {
    expect(validateChangePassword('OldPass123', 'NewPass1234', 'NewPass1234')).toBeNull()
  })
  it('has a message for every error', () => {
    for (const message of Object.values(CHANGE_PASSWORD_MESSAGES)) expect(message.length).toBeGreaterThan(5)
  })
})

describe('passwordStrength', () => {
  it('shows nothing for an empty box', () => {
    expect(passwordStrength('')).toEqual({ level: 0, label: '' })
  })
  it('flags short passwords', () => {
    expect(passwordStrength('abc12').level).toBe(0)
  })
  it('rates by length and variety', () => {
    expect(passwordStrength('abcdefgh').level).toBe(1)
    expect(passwordStrength('abcdefghijkl').level).toBe(2)
    expect(passwordStrength('Abcdefgh1234').level).toBe(3)
    expect(passwordStrength('correct-horse-battery').level).toBe(3)
  })
})
