import { describe, expect, it } from 'vitest'
import { isResetNext, isValidEmail, resetRedirectUrl, validateNewPassword } from '@/lib/auth/reset-password'

describe('isResetNext', () => {
  it('accepts only the exact reset path', () => {
    expect(isResetNext('/reset-password')).toBe(true)
    expect(isResetNext('/reset-password/')).toBe(false)
    expect(isResetNext('https://evil.example/reset-password')).toBe(false)
    expect(isResetNext('//evil.example')).toBe(false)
    expect(isResetNext('/student-dashboard')).toBe(false)
    expect(isResetNext(null)).toBe(false)
    expect(isResetNext(undefined)).toBe(false)
  })
})

describe('isValidEmail', () => {
  it('checks the basic shape', () => {
    expect(isValidEmail('a@b.co')).toBe(true)
    expect(isValidEmail('a@b')).toBe(false)
    expect(isValidEmail('a b@c.de')).toBe(false)
    expect(isValidEmail('a@' + 'x'.repeat(260) + '.com')).toBe(false)
  })
})

describe('validateNewPassword', () => {
  it('rejects short passwords first', () => {
    expect(validateNewPassword('abc', 'abc')).toBe('too_short')
    expect(validateNewPassword('1234567', 'different')).toBe('too_short')
  })
  it('rejects passwords longer than 72 bytes, counting multi-byte characters', () => {
    expect(validateNewPassword('a'.repeat(73), 'a'.repeat(73))).toBe('too_long')
    expect(validateNewPassword('é'.repeat(37), 'é'.repeat(37))).toBe('too_long')
    expect(validateNewPassword('a'.repeat(72), 'a'.repeat(72))).toBeNull()
  })
  it('requires both boxes to match', () => {
    expect(validateNewPassword('Secret123', 'Secret124')).toBe('mismatch')
    expect(validateNewPassword('Secret123', 'Secret123')).toBeNull()
  })
})

describe('resetRedirectUrl', () => {
  it('builds the callback address with a plain, unencoded next path', () => {
    expect(resetRedirectUrl('https://hostel-mess-platform.vercel.app')).toBe(
      'https://hostel-mess-platform.vercel.app/auth/callback?next=/reset-password',
    )
    expect(resetRedirectUrl('http://localhost:3000/')).toBe('http://localhost:3000/auth/callback?next=/reset-password')
  })
})
