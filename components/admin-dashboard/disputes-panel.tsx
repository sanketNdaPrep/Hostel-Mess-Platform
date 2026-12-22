'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { resolveDisputeForOwner, resolveDisputeForStudent, type OpenDispute } from '@/app/admin-dashboard/actions'

export function DisputesPanel({ disputes, loadError }: { disputes: OpenDispute[]; loadError: boolean }) {
  const router = useRouter()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ id: string; message: string; error: boolean } | null>(null)
  const [isPending, startTransition] = useTransition()

  function resolve(id: string, outcome: 'student' | 'owner') {
    setPendingId(id)
    setFeedback(null)
    startTransition(async () => {
      const result = outcome === 'student'
        ? await resolveDisputeForStudent(id)
        : await resolveDisputeForOwner(id)
      setFeedback({ id, message: result.message, error: !result.success })
      setPendingId(null)
      if (result.success) router.refresh()
    })
  }

  if (loadError) return <Card className="p-6 text-sm text-rose-700">Open disputes could not be loaded. Refresh and try again.</Card>
  if (disputes.length === 0) return <Card className="flex flex-col items-center gap-2 border-dashed p-10 text-center"><CheckCircle2 className="h-8 w-8 text-leaf-700" aria-hidden="true" /><h2 className="font-semibold text-ink-900">No open disputes</h2><p className="text-sm text-ink-500">New meal disagreements will appear here.</p></Card>

  return <div className="grid gap-4">{disputes.map((dispute) => <Card key={dispute.dispute_id} className="p-5 shadow-card motion-preset-fade motion-duration-300">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-700"><ShieldAlert className="h-4 w-4" aria-hidden="true" /> Open dispute</div>
        <h3 className="mt-2 text-lg font-bold text-ink-900">{dispute.student_name} <span className="font-normal text-ink-500">vs.</span> {dispute.owner_name}</h3>
        <p className="mt-1 text-sm text-ink-500">{new Date(dispute.meal_date + 'T12:00:00Z').toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })} · {dispute.meal_type}</p>
      </div>
      <span className="rounded-full border-[1.5px] border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">Needs review</span>
    </div>
    <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-warmborder bg-canvas p-3 text-sm leading-6 text-ink-700">{dispute.reason}</p>
    {feedback?.id === dispute.dispute_id ? <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mt-3 text-sm text-rose-700' : 'mt-3 text-sm text-leaf-700'}>{feedback.message}</p> : null}
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      <Button variant="outline" className="min-h-11" disabled={isPending} onClick={() => resolve(dispute.dispute_id, 'student')}>{pendingId === dispute.dispute_id && isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Credit meal to student</Button>
      <Button className="min-h-11" disabled={isPending} onClick={() => resolve(dispute.dispute_id, 'owner')}>{pendingId === dispute.dispute_id && isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm served for owner</Button>
    </div>
  </Card>)}</div>
}
