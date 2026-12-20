import type { Metadata } from 'next'

export const SITE_NAME = 'Hostel Mess Platform'
export const SITE_DESCRIPTION =
  'Find trusted hostel mess and tiffin services near you, pause meals before the cutoff, and keep a verified record of every meal.'

/** Pages a search engine may list. Everything else needs a login and is kept out of search. */
export const PUBLIC_PATHS = ['/', '/login', '/register'] as const

/** Use on any page that shows account data or needs a session. */
export const PRIVATE_PAGE_METADATA: Pick<Metadata, 'robots'> = {
  robots: { index: false, follow: false },
}

type SiteUrlEnv = {
  NEXT_PUBLIC_SITE_URL?: string
  VERCEL_PROJECT_PRODUCTION_URL?: string
}

const LOCAL_URL = 'http://localhost:3000'

function toOrigin(value: string | undefined, allowBareHost: boolean): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : allowBareHost ? 'https://' + trimmed : null
  if (!withProtocol) return null
  try {
    return new URL(withProtocol).origin
  } catch {
    return null
  }
}

/**
 * Canonical origin of the site (no trailing slash).
 * Order: NEXT_PUBLIC_SITE_URL, then Vercel's production domain, then localhost.
 */
export function resolveSiteUrl(env: SiteUrlEnv): string {
  return (
    toOrigin(env.NEXT_PUBLIC_SITE_URL, false) ??
    toOrigin(env.VERCEL_PROJECT_PRODUCTION_URL, true) ??
    LOCAL_URL
  )
}

export function getSiteUrl(): string {
  return resolveSiteUrl({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  })
}

/**
 * Google Search Console "HTML tag" verification code (the `content` value of the meta tag), or undefined.
 * It is public by design, but it comes from an environment variable so it can be changed without a code edit.
 * Only letters, digits, `-` and `_` are accepted, so a bad value can never break the page head.
 */
export function resolveGoogleVerification(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed && /^[A-Za-z0-9_-]{10,100}$/.test(trimmed) ? trimmed : undefined
}
