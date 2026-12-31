'use client'

import { useState, useTransition } from 'react'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { removeAwayAction } from '@/app/student-dashboard/my-tiffin/away-actions'
import { Button } from '@/components/ui/button'

/** Removes one away entry (the undo). Shows a spinner while it works and the reason if it fails. */
export function RemoveAwayButton({ trackerId, awayId, label }: { trackerId: string; awayId: string; label: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove() {
    setError(null)
    startTransition(async () => {
      const result = await removeAwayAction(trackerId, awayId)
      if (!result.success) setError(result.message)
    })
  }

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <Button variant="ghost" size="sm" onClick={remove} disabled={pending} aria-busy={pending} aria-label={'Remove away entry: ' + label} className="text-rose-700 hover:bg-rose-50 hover:text-rose-700">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
        {pending ? 'Removing…' : 'Remove'}
      </Button>
      {error ? <p role="alert" className="max-w-[12rem] text-right text-xs text-rose-700">{error}</p> : null}
    </div>
  )
}
