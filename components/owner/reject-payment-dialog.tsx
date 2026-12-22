'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, XCircle } from 'lucide-react'
import { rejectSubscription } from '@/app/owner-dashboard/actions'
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
import {
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
  normalizeRejectionReason,
} from '@/lib/payments/reject-reason'

type RejectPaymentDialogProps = {
  subscriptionId: string
  studentName: string
  disabled?: boolean
}

/** Owner declines a pending payment request and tells the student why. The server repeats every check. */
export function RejectPaymentDialog({ subscriptionId, studentName, disabled = false }: RejectPaymentDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const check = normalizeRejectionReason(reason)

  function handleOpenChange(next: boolean) {
    if (isPending) return
    setOpen(next)
    if (!next) {
      setReason('')
      setMessage(null)
    }
  }

  function handleReject() {
    if (!check.valid) {
      setMessage(check.message)
      return
    }
    setMessage(null)
    startTransition(async () => {
      try {
        const result = await rejectSubscription(subscriptionId, check.reason)
        if (result.success) {
          setOpen(false)
          setReason('')
          router.refresh()
        } else {
          setMessage(result.message)
        }
      } catch {
        setMessage('The request could not be rejected. Check your connection and try again.')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11 w-full" disabled={disabled}>
          Reject request
          <XCircle className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {studentName}&apos;s request?</DialogTitle>
          <DialogDescription>
            The student will see your reason and can send a new request later. Only use this when you did not receive the payment or it does not match the plan.
          </DialogDescription>
        </DialogHeader>
        <div>
          <label htmlFor={'reject-reason-' + subscriptionId} className="text-sm font-medium text-stone-900">Reason for the student</label>
          <textarea
            id={'reject-reason-' + subscriptionId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={REJECTION_REASON_MAX_LENGTH}
            rows={3}
            disabled={isPending}
            placeholder="For example: I did not receive the payment of the plan amount."
            aria-describedby={'reject-reason-help-' + subscriptionId}
            className="mt-1.5 flex w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-base text-stone-900 shadow-sm outline-none transition placeholder:text-stone-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          />
          <p id={'reject-reason-help-' + subscriptionId} className="mt-1 text-xs text-stone-500">
            {REJECTION_REASON_MIN_LENGTH} to {REJECTION_REASON_MAX_LENGTH} characters · {reason.length}/{REJECTION_REASON_MAX_LENGTH}
          </p>
          {message ? <p role="alert" className="mt-2 text-xs text-rose-700">{message}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" className="min-h-11" disabled={isPending} onClick={() => handleOpenChange(false)}>
            Keep request
          </Button>
          <Button type="button" variant="destructive" className="min-h-11" disabled={isPending || !check.valid} onClick={handleReject}>
            {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
            {isPending ? 'Rejecting…' : 'Reject request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
