'use client'

import { useId, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, LoaderCircle } from 'lucide-react'
import { submitListingRequest } from '@/app/listing-requests/actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { REQUEST_DETAILS_MAX, parseListingRequest, type RequestKind } from '@/lib/listings/listing-requests'

type ListingRequestDialogProps = {
  messId: string
  messName: string
  kind: RequestKind
  triggerLabel: string
  triggerIcon?: ReactNode
  triggerVariant?: 'default' | 'outline'
  disabled?: boolean
}

const COPY: Record<RequestKind, { title: string; description: string; detailsLabel: string; placeholder: string; submit: string }> = {
  claim: {
    title: 'Claim this listing',
    description:
      'The admin will call the phone number printed in the listing to confirm you run this mess. If it matches, the listing moves to your owner dashboard, where you add plans, payment details and your menu.',
    detailsLabel: 'How can the admin confirm it is yours?',
    placeholder: 'For example: I am the owner. The listed number is my shop phone.',
    submit: 'Send claim request',
  },
  removal: {
    title: 'Ask to remove this listing',
    description:
      'Use this if the mess has closed, the details are wrong, or you do not want it listed. The admin reviews every request. Nothing is deleted: an approved request only hides the listing.',
    detailsLabel: 'Why should it be removed?',
    placeholder: 'For example: This mess closed in 2025.',
    submit: 'Send removal request',
  },
}

/** A signed-in person asks the admin to hand over or hide an imported listing. The server repeats every check. */
export function ListingRequestDialog({
  messId,
  messName,
  kind,
  triggerLabel,
  triggerIcon,
  triggerVariant = 'outline',
  disabled = false,
}: ListingRequestDialogProps) {
  const router = useRouter()
  const uid = useId()
  const copy = COPY[kind]
  const [open, setOpen] = useState(false)
  const [details, setDetails] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<{ details?: string; phone?: string }>({})
  const [message, setMessage] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleOpenChange(next: boolean) {
    if (isPending) return
    setOpen(next)
    if (!next) {
      setErrors({})
      setMessage(null)
      if (sent) router.refresh()
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const check = parseListingRequest({ kind, details, phone })
    if (!check.ok) {
      setErrors(check.field === 'phone' ? { phone: check.message } : { details: check.message })
      setMessage(null)
      return
    }
    setErrors({})
    setMessage(null)
    startTransition(async () => {
      try {
        const result = await submitListingRequest({ messId, kind, details, phone })
        if (result.success) setSent(result.message)
        else setMessage(result.message)
      } catch {
        setMessage('The request could not be sent. Check your connection and try again.')
      }
    })
  }

  const detailsId = uid + '-details'
  const phoneId = uid + '-phone'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant={triggerVariant} className="min-h-11 w-full sm:w-auto" disabled={disabled}>
          {triggerIcon}
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {sent ? (
          <>
            <p role="status" className="flex items-start gap-2 rounded-xl bg-leaf-50 p-3 text-sm leading-6 text-leaf-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{sent}</span>
            </p>
            <DialogFooter>
              <Button type="button" className="min-h-11" onClick={() => handleOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <p className="text-sm font-semibold text-ink-900">{messName}</p>
            <div>
              <label htmlFor={detailsId} className="text-sm font-medium text-ink-900">{copy.detailsLabel}</label>
              <textarea
                id={detailsId}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={REQUEST_DETAILS_MAX}
                rows={4}
                disabled={isPending}
                placeholder={copy.placeholder}
                aria-invalid={errors.details ? true : undefined}
                aria-describedby={errors.details ? detailsId + '-error' : detailsId + '-help'}
                className="mt-1.5 flex w-full rounded-lg border border-warmborder bg-white px-3 py-2 text-base text-ink-900 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              />
              {errors.details ? (
                <p id={detailsId + '-error'} role="alert" className="mt-1 text-xs text-rose-700">{errors.details}</p>
              ) : (
                <p id={detailsId + '-help'} className="mt-1 text-xs text-ink-500">{details.length}/{REQUEST_DETAILS_MAX}</p>
              )}
            </div>
            <div>
              <label htmlFor={phoneId} className="text-sm font-medium text-ink-900">Your phone number</label>
              <input
                id={phoneId}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                disabled={isPending}
                placeholder="98765 43210"
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={phoneId + '-help'}
                className="mt-1.5 flex min-h-11 w-full rounded-lg border border-warmborder bg-white px-3 text-base text-ink-900 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              />
              <p id={phoneId + '-help'} className={errors.phone ? 'mt-1 text-xs text-rose-700' : 'mt-1 text-xs text-ink-500'} role={errors.phone ? 'alert' : undefined}>
                {errors.phone ?? 'Only the admin sees this. They may call you to confirm.'}
              </p>
            </div>
            {message ? <p role="alert" className="text-xs text-rose-700">{message}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" className="min-h-11" disabled={isPending} onClick={() => handleOpenChange(false)}>Cancel</Button>
              <Button type="submit" className="min-h-11" disabled={isPending}>
                {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
                {isPending ? 'Sending…' : copy.submit}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
