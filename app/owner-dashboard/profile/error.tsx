'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function OwnerProfileError({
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
      title="We couldn't load your profile"
      message="Your mess and your students are safe. Please try again in a moment."
      onRetry={reset}
      digest={error.digest}
      homeHref="/owner-dashboard"
      homeLabel="Back to dashboard"
    />
  )
}
