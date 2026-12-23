import { beforeEach, describe, expect, it, vi } from 'vitest'

const redirectMock = vi.fn((path: string) => {
  throw new Error('NEXT_REDIRECT:' + path)
})
vi.mock('next/navigation', () => ({ redirect: (path: string) => redirectMock(path) }))

type ClaimsResult = { data: { claims: { sub?: unknown } } | null; error: unknown }
type ProfileResult = { data: { role: string | null } | null; error: unknown }

let claimsResult: ClaimsResult = { data: null, error: new Error('no session') }
let profileResult: ProfileResult = { data: null, error: null }
let createClientError: Error | null = null

vi.mock('@/utils/supabase/server', () => ({
  createClient: async () => {
    if (createClientError) throw createClientError
    return {
      auth: { getClaims: async () => claimsResult },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => profileResult }) }) }),
    }
  },
}))

import { redirectSignedInUser } from '@/utils/supabase/redirect-signed-in'

beforeEach(() => {
  redirectMock.mockClear()
  claimsResult = { data: null, error: new Error('no session') }
  profileResult = { data: null, error: null }
  createClientError = null
})

describe('redirectSignedInUser', () => {
  it('does nothing for a signed-out visitor', async () => {
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it.each([
    ['student', '/student-dashboard'],
    ['mess_owner', '/owner-dashboard'],
    ['admin', '/admin-dashboard'],
  ])('sends a signed-in %s to %s', async (role, path) => {
    claimsResult = { data: { claims: { sub: 'user-1' } }, error: null }
    profileResult = { data: { role }, error: null }
    await expect(redirectSignedInUser()).rejects.toThrow('NEXT_REDIRECT:' + path)
  })

  it('does not redirect when the role is missing or unknown', async () => {
    claimsResult = { data: { claims: { sub: 'user-1' } }, error: null }
    profileResult = { data: null, error: null }
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    profileResult = { data: { role: 'something_else' }, error: null }
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it('ignores a session without a usable subject', async () => {
    claimsResult = { data: { claims: { sub: '' } }, error: null }
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    claimsResult = { data: { claims: { sub: 42 } }, error: null }
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it('lets the public page render if the session check itself fails', async () => {
    createClientError = new Error('missing env')
    await expect(redirectSignedInUser()).resolves.toBeUndefined()
    expect(redirectMock).not.toHaveBeenCalled()
  })
})
