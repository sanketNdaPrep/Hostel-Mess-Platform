'use client'

import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { ErrorState } from '@/components/ErrorState'

export default function AdminDashboardError({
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
      title="We couldn't load the admin dashboard"
      message="No changes were made. Please try again in a moment."
      onRetry={reset}
      digest={error.digest}
      homeHref="/admin-dashboard"
      homeLabel="Back to dashboard"
    />
  )
}
