'use client'

import type { ComponentProps, ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

type SubmitProps = {
  children: ReactNode
  /** Text shown next to the spinner while the form is being processed. */
  pendingText: string
}

function Spinner() {
  return <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
}

/** Announces the pending state to screen readers; button text changes alone are not reliably read out. */
function PendingAnnouncement({ pending, text }: { pending: boolean; text: string }) {
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {pending ? text : ''}
    </span>
  )
}

/**
 * Submit button for a `<form action={serverAction}>` form (shadcn style).
 * Shows a spinner and disables itself from the moment the form is submitted until the
 * server action finishes and the next page has loaded, so it cannot be pressed twice.
 */
export function SubmitButton({
  children,
  pendingText,
  className,
  disabled,
  ...props
}: SubmitProps & Omit<ComponentProps<typeof Button>, 'type' | 'children'>) {
  const { pending } = useFormStatus()
  return (
    <>
      <Button
        {...props}
        type="submit"
        disabled={disabled || pending}
        aria-busy={pending}
        className={className}
      >
        {pending ? <Spinner /> : null}
        {pending ? pendingText : children}
      </Button>
      <PendingAnnouncement pending={pending} text={pendingText} />
    </>
  )
}

/** Same behaviour for the large green buttons on the login and sign-up pages (`.primary-button`). */
export function AuthSubmitButton({ children, pendingText }: SubmitProps) {
  const { pending } = useFormStatus()
  return (
    <>
      <button className="primary-button gap-2" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? <Spinner /> : null}
        {pending ? pendingText : children}
      </button>
      <PendingAnnouncement pending={pending} text={pendingText} />
    </>
  )
}
