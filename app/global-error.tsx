'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'

/**
 * Last-resort boundary that replaces the whole document when the root layout
 * itself fails. It cannot rely on the app's CSS, so styles are inline.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f8fafc', color: '#0f172a' }}>
        <main style={{ maxWidth: 420, margin: '0 auto', padding: '4rem 1rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.25rem', margin: 0 }}>Something went wrong</h1>
          <p role="alert" style={{ color: '#475569', lineHeight: 1.6 }}>
            The app hit an unexpected problem. Your data is safe. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              minHeight: 44,
              padding: '0 1.5rem',
              border: 0,
              borderRadius: 8,
              background: '#176b63',
              color: '#fff',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
          {error.digest ? <p style={{ color: '#94a3b8', fontSize: 11 }}>Reference: {error.digest}</p> : null}
        </main>
      </body>
    </html>
  )
}
