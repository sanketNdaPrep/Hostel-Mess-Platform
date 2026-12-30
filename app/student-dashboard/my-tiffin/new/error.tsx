'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function NewTrackerError({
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
      title="We couldn't open the tracker form"
      message="Nothing was saved. Please try again in a moment."
      onRetry={reset}
      digest={error.digest}
      homeHref="/student-dashboard"
      homeLabel="Back to dashboard"
    />
  )
}
