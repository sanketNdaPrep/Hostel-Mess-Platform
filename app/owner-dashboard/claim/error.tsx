'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function ClaimListingError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <ErrorState
      title="We couldn't load this page"
      message="Your mess and your students are not affected. Please try again in a moment."
      onRetry={reset}
      digest={error.digest}
      homeHref="/owner-dashboard"
      homeLabel="Back to dashboard"
    />
  )
}
