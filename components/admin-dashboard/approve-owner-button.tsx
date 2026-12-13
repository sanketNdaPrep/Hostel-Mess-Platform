'use client'

import { useState, useTransition } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { approveOwner } from '@/app/admin-dashboard/actions'
import { Button } from '@/components/ui/button'

export function ApproveOwnerButton({ userId, applicationId }: { userId: string; applicationId: string }) {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const [approved, setApproved] = useState(false)

  function handleApprove() {
    setMessage(null)
    startTransition(async () => {
      const result = await approveOwner(userId, applicationId)
      setMessage(result.message)
      setApproved(result.success)
    })
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" onClick={handleApprove} disabled={isPending || approved} className="min-h-11 w-full sm:w-auto">
        {isPending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
        {isPending ? 'Approving…' : approved ? 'Approved' : 'Approve application'}
      </Button>
      {message ? <p role={approved ? 'status' : 'alert'} className={approved ? 'text-xs leading-5 text-emerald-700' : 'text-xs leading-5 text-rose-700'}>{message}</p> : null}
    </div>
  )
}
