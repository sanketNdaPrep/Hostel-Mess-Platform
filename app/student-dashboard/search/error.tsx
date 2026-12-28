'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function SearchError({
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
      title="We couldn't load the search"
      message="Please try again in a moment. Your subscription and meals are not affected."
      onRetry={reset}
      digest={error.digest}
      homeHref="/student-dashboard"
      homeLabel="Back to your dashboard"
    />
  )
}
