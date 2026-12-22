'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, XCircle } from 'lucide-react'
import { cancelPendingSubscription } from '@/app/student-dashboard/actions'
import { Button } from '@/components/ui/button'

/** Two-step cancel: the student first asks, then confirms, so a mis-tap cannot withdraw a payment request. */
export function CancelRequestButton({ subscriptionId }: { subscriptionId: string }) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleCancel() {
    setMessage(null)
    startTransition(async () => {
      try {
        const result = await cancelPendingSubscription(subscriptionId)
        if (result.success) {
          router.refresh()
        } else {
          setMessage(result.message)
          setConfirming(false)
        }
      } catch {
        setMessage('We could not cancel your request. Check your connection and try again.')
        setConfirming(false)
      }
    })
  }

  return (
    <div className="mt-4">
      {confirming ? (
        <div className="rounded-xl border border-turmeric-200 bg-white/80 p-3" role="group" aria-label="Confirm cancelling your request">
          <p className="text-sm text-stone-800">Cancel this request? If you already paid, ask the mess owner for a refund directly. The platform does not handle money.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="destructive" className="min-h-11" disabled={isPending} onClick={handleCancel}>
              {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
              {isPending ? 'Cancelling…' : 'Yes, cancel request'}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={isPending} onClick={() => setConfirming(false)}>
              Keep my request
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="outline" className="min-h-11" onClick={() => { setMessage(null); setConfirming(true) }}>
          Cancel request
        </Button>
      )}
      {message ? <p role="alert" className="mt-2 text-xs text-rose-700">{message}</p> : null}
    </div>
  )
}
