'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'
import { Check, CircleX, Flag, HandHelping, LoaderCircle, Phone } from 'lucide-react'
import { decideListingRequest, type ListingRequestRow } from '@/app/admin-dashboard/actions'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DECISION_NOTE_MAX, KIND_LABELS, isRequestKind, type RequestKind } from '@/lib/listings/listing-requests'
import { formatPhone } from '@/lib/profile/details'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={'tel:' + phone} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-leaf-700 underline underline-offset-2">
      <Phone className="h-4 w-4" aria-hidden="true" />
      {formatPhone(phone)}
    </a>
  )
}

function PendingCard({ row }: { row: ListingRequestRow }) {
  const router = useRouter()
  const uid = useId()
  const kind: RequestKind = isRequestKind(row.kind) ? row.kind : 'removal'
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null)
  const [isPending, startTransition] = useTransition()
  const KindIcon = kind === 'claim' ? HandHelping : Flag

  function decide(approve: boolean) {
    setFeedback(null)
    startTransition(async () => {
      try {
        const result = await decideListingRequest(row.request_id, approve, approve ? '' : note)
        setFeedback({ message: result.message, error: !result.success })
        if (result.success) router.refresh()
      } catch {
        setFeedback({ message: 'The decision could not be saved. Check your connection and try again.', error: true })
      }
    })
  }

  return (
    <Card className="p-5 shadow-card motion-preset-fade motion-duration-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-700">
            <KindIcon className="h-4 w-4" aria-hidden="true" /> {KIND_LABELS[kind]}
          </div>
          <h3 className="mt-2 break-words text-lg font-bold text-ink-900">{row.mess_name}</h3>
          {row.mess_area ? <p className="mt-0.5 break-words text-sm text-ink-500">{row.mess_area}</p> : null}
        </div>
        <span className="rounded-full border-[1.5px] border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
          Sent {formatDate(row.created_at)}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold text-ink-500">Number printed in the listing</dt>
          <dd className="mt-1 font-medium text-ink-700">{row.listed_phone ? <PhoneLink phone={row.listed_phone} /> : 'No number listed'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-500">Asked by ({row.requester_role === 'mess_owner' ? 'mess owner' : 'student'})</dt>
          <dd className="mt-1 break-words font-medium text-ink-700">{row.requester_name}</dd>
          {row.requester_email ? <dd className="break-all text-xs text-ink-500">{row.requester_email}</dd> : null}
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-500">Their phone</dt>
          <dd className="mt-1 font-medium text-ink-700"><PhoneLink phone={row.contact_phone} /></dd>
        </div>
      </dl>

      <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-warmborder bg-canvas p-3 text-sm leading-6 text-ink-700">{row.details}</p>
      {kind === 'claim' ? (
        <p className="mt-3 text-xs leading-5 text-ink-500">
          Call the number printed in the listing, not only the asker&apos;s number, and approve only if the person who answers confirms it. Approving
          gives the asker control of this listing, including where students send payments.
        </p>
      ) : (
        <p className="mt-3 text-xs leading-5 text-ink-500">Approving hides the listing. Nothing is deleted.</p>
      )}

      {rejecting ? (
        <div className="mt-4">
          <label htmlFor={uid + '-note'} className="text-sm font-medium text-ink-900">Reason (the person will see it)</label>
          <textarea
            id={uid + '-note'}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={DECISION_NOTE_MAX}
            rows={2}
            disabled={isPending}
            className="mt-1.5 flex w-full rounded-lg border border-warmborder bg-white px-3 py-2 text-base text-ink-900 shadow-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-50 sm:text-sm"
          />
        </div>
      ) : null}
      {feedback ? <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mt-3 text-sm text-rose-700' : 'mt-3 text-sm text-leaf-700'}>{feedback.message}</p> : null}

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {rejecting ? (
          <>
            <Button variant="outline" className="min-h-11" disabled={isPending} onClick={() => { setRejecting(false); setFeedback(null) }}>Cancel</Button>
            <Button variant="destructive" className="min-h-11" disabled={isPending || note.trim().length < 3} onClick={() => decide(false)}>
              {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <CircleX className="h-4 w-4" aria-hidden="true" />}
              Confirm rejection
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" className="min-h-11" disabled={isPending} onClick={() => setRejecting(true)}>
              <CircleX className="h-4 w-4" aria-hidden="true" /> Reject…
            </Button>
            <Button className="min-h-11" disabled={isPending} onClick={() => decide(true)}>
              {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
              {kind === 'claim' ? 'Approve claim' : 'Approve removal'}
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

export function ListingRequestsPanel({ requests, loadError }: { requests: ListingRequestRow[]; loadError: boolean }) {
  if (loadError) return <Card className="p-6 text-sm text-rose-700">Listing requests could not be loaded. Refresh and try again.</Card>
  const pending = requests.filter((row) => row.status === 'pending')
  const decided = requests.filter((row) => row.status !== 'pending')

  return (
    <div className="grid gap-6">
      {pending.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border-dashed p-10 text-center">
          <Check className="h-8 w-8 text-leaf-700" aria-hidden="true" />
          <h2 className="font-semibold text-ink-900">No requests waiting</h2>
          <p className="text-sm text-ink-500">Claims and removal requests for imported listings will appear here.</p>
        </Card>
      ) : (
        <div className="grid gap-4">{pending.map((row) => <PendingCard key={row.request_id} row={row} />)}</div>
      )}

      {decided.length > 0 ? (
        <section aria-labelledby="decided-requests-heading">
          <h2 id="decided-requests-heading" className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-500">Recent decisions</h2>
          <ul className="divide-y divide-warmborder rounded-2xl border border-warmborder bg-white">
            {decided.map((row) => (
              <li key={row.request_id} className="space-y-1 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-words font-semibold text-ink-900">{row.mess_name}</p>
                  <span className={row.status === 'approved' ? 'font-semibold text-leaf-800' : 'font-semibold text-rose-700'}>
                    {row.status === 'approved' ? 'Approved' : 'Rejected'}
                  </span>
                </div>
                <p className="text-ink-700">
                  {isRequestKind(row.kind) ? KIND_LABELS[row.kind] : row.kind} · {row.requester_name}
                  {row.decided_at ? ' · ' + formatDate(row.decided_at) : ''}
                </p>
                {row.decision_note ? <p className="text-ink-500">Note: {row.decision_note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
