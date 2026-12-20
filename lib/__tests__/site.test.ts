import { describe, expect, it } from 'vitest'
import { PUBLIC_PATHS, resolveSiteUrl, resolveGoogleVerification } from '../site'

describe('resolveSiteUrl', () => {
  it('prefers NEXT_PUBLIC_SITE_URL and drops any path or trailing slash', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://mess.example.com/', VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app' })).toBe(
      'https://mess.example.com',
    )
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'https://mess.example.com/app?x=1' })).toBe('https://mess.example.com')
  })

  it('falls back to the Vercel production domain, which has no protocol', () => {
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'hostel-mess-platform.vercel.app' })).toBe(
      'https://hostel-mess-platform.vercel.app',
    )
  })

  it('falls back to localhost when nothing usable is set', () => {
    expect(resolveSiteUrl({})).toBe('http://localhost:3000')
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'not a url', VERCEL_PROJECT_PRODUCTION_URL: '' })).toBe('http://localhost:3000')
  })

  it('does not accept a bare host in NEXT_PUBLIC_SITE_URL', () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: 'mess.example.com' })).toBe('http://localhost:3000')
  })
})

describe('PUBLIC_PATHS', () => {
  it('lists only pages that work without signing in', () => {
    expect([...PUBLIC_PATHS]).toEqual(['/', '/login', '/register'])
  })
})

describe('resolveGoogleVerification', () => {
  it('returns a valid Search Console code, trimmed', () => {
    expect(resolveGoogleVerification('  abcDEF123_-xyzABC456  ')).toBe('abcDEF123_-xyzABC456')
  })

  it('ignores a missing, empty, too short or unsafe value', () => {
    expect(resolveGoogleVerification(undefined)).toBeUndefined()
    expect(resolveGoogleVerification('   ')).toBeUndefined()
    expect(resolveGoogleVerification('short')).toBeUndefined()
    expect(resolveGoogleVerification('abc"><script>alert(1)</script>')).toBeUndefined()
  })
})
