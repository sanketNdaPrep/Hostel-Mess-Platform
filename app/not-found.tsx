import type { Metadata } from 'next'
import { ErrorState } from '@/components/ErrorState'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <ErrorState
      variant="not-found"
      title="Page not found"
      message="The page you are looking for does not exist or may have moved."
    />
  )
}
