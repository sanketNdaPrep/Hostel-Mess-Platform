import type { BrowserOptions } from '@sentry/nextjs'

/**
 * Shared Sentry options. Errors only: no tracing, no replay, and no cookies,
 * headers, request bodies, query strings or user info (the Supabase session
 * cookie must never leave the app). With no DSN configured the SDK stays disabled.
 */
export const sentryOptions: Pick<BrowserOptions, 'dsn' | 'tracesSampleRate' | 'dataCollection'> = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || undefined,
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
}
