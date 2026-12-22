'use client'

import Link from 'next/link'
import { AlertTriangle, Compass, Home, RotateCcw } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/utils/cn'

type ErrorStateProps = {
  title?: string
  message?: string
  /** Retry handler from the Next.js error boundary. Omit for static pages such as 404. */
  onRetry?: () => void
  digest?: string
  homeHref?: string
  homeLabel?: string
  variant?: 'error' | 'not-found'
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'We hit an unexpected problem. Your data is safe. Please try again.',
  onRetry,
  digest,
  homeHref = '/',
  homeLabel = 'Go to home',
  variant = 'error',
}: ErrorStateProps) {
  const Icon = variant === 'not-found' ? Compass : AlertTriangle

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-4 py-12 text-center">
      <span
        className={
          variant === 'not-found'
            ? 'grid h-14 w-14 place-items-center rounded-2xl bg-stone-100 text-stone-600'
            : 'grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600'
        }
      >
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-xl font-bold text-stone-950">{title}</h1>
      <p role={variant === 'error' ? 'alert' : undefined} className="mt-2 text-sm leading-6 text-stone-600">
        {message}
      </p>
      <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        {onRetry ? (
          <Button type="button" size="lg" className="min-h-11 w-full sm:w-auto" onClick={onRetry}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        ) : null}
        <Link
          href={homeHref}
          className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-h-11 w-full sm:w-auto')}
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          {homeLabel}
        </Link>
      </div>
      {digest ? <p className="mt-6 text-[11px] text-stone-400">Reference: {digest}</p> : null}
    </main>
  )
}
