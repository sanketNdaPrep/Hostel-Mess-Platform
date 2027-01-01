import { describe, expect, it } from 'vitest'
import { AVATAR_BUCKET, buildAvatarPath, isOwnAvatarPath, isUuid } from '@/lib/profile/avatar'

const USER = '0a1b2c3d-1111-2222-3333-444455556666'
const OTHER = '9f8e7d6c-1111-2222-3333-444455556666'
const FILE = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'

describe('avatar paths', () => {
  it('uses the private profile-pictures bucket', () => {
    expect(AVATAR_BUCKET).toBe('profile-pictures')
  })

  it('builds a path inside the account folder', () => {
    expect(buildAvatarPath(USER, FILE, 'webp')).toBe(`${USER}/avatar-${FILE}.webp`)
    expect(buildAvatarPath(USER, FILE, 'jpg')).toBe(`${USER}/avatar-${FILE}.jpg`)
  })

  it('accepts a built path for the same account', () => {
    expect(isOwnAvatarPath(buildAvatarPath(USER, FILE, 'webp'), USER)).toBe(true)
    expect(isOwnAvatarPath(buildAvatarPath(USER, FILE, 'jpg'), USER)).toBe(true)
  })

  it('refuses a path in someone else folder', () => {
    expect(isOwnAvatarPath(buildAvatarPath(OTHER, FILE, 'webp'), USER)).toBe(false)
  })

  it('refuses traversal, nesting, odd names and extensions', () => {
    expect(isOwnAvatarPath(`${USER}/../${OTHER}/avatar-${FILE}.webp`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/sub/avatar-${FILE}.webp`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/avatar-${FILE}.svg`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/avatar-${FILE}.webp.exe`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/avatar-not-a-uuid.webp`, USER)).toBe(false)
    expect(isOwnAvatarPath(`${USER}/${FILE}.webp`, USER)).toBe(false)
    expect(isOwnAvatarPath(`/${USER}/avatar-${FILE}.webp`, USER)).toBe(false)
    expect(isOwnAvatarPath('', USER)).toBe(false)
  })

  it('refuses anything that is not a string or when the account id is not a uuid', () => {
    expect(isOwnAvatarPath(null, USER)).toBe(false)
    expect(isOwnAvatarPath(42, USER)).toBe(false)
    expect(isOwnAvatarPath(buildAvatarPath(USER, FILE, 'webp'), 'not-a-uuid')).toBe(false)
  })

  it('recognises uuids', () => {
    expect(isUuid(USER)).toBe(true)
    expect(isUuid('abc')).toBe(false)
  })
})
