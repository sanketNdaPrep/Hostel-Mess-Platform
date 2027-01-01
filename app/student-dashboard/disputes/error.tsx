'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function StudentDisputesError({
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
      title="We couldn't load your disputes"
      message="Your meals and plan are safe. Please try again in a moment."
      onRetry={reset}
      digest={error.digest}
      homeHref="/student-dashboard"
      homeLabel="Back to dashboard"
    />
  )
}
