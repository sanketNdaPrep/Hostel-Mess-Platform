import { describe, expect, it } from 'vitest'
import { PROFILE_ROLE_LABEL, profileDisplayName, profileInitial } from '@/lib/profile/identity'

describe('profileInitial', () => {
  it('uses the first letter of the name in capitals', () => {
    expect(profileInitial('sanket kumar')).toBe('S')
    expect(profileInitial('  Asha ')).toBe('A')
  })

  it('falls back to a question mark when there is no name', () => {
    expect(profileInitial(null)).toBe('?')
    expect(profileInitial(undefined)).toBe('?')
    expect(profileInitial('   ')).toBe('?')
  })

  it('keeps a multi-unit character whole', () => {
    expect(profileInitial('😀 Sam')).toBe('😀')
  })
})

describe('profileDisplayName', () => {
  it('cleans up spaces', () => {
    expect(profileDisplayName('  Sanket   Kumar ')).toBe('Sanket Kumar')
  })

  it('uses a neutral fallback when the name is missing', () => {
    expect(profileDisplayName(null)).toBe('Your account')
    expect(profileDisplayName('  ')).toBe('Your account')
  })
})

describe('PROFILE_ROLE_LABEL', () => {
  it('names both roles in plain words', () => {
    expect(PROFILE_ROLE_LABEL.student).toBe('Student')
    expect(PROFILE_ROLE_LABEL.owner).toBe('Mess owner')
  })
})
