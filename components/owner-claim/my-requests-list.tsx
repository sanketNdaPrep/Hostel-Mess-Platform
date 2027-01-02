import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import type { MyListingRequest } from '@/lib/listings/fetch-claim'
import { KIND_LABELS, requestStatusText } from '@/lib/listings/listing-requests'

const STATUS_STYLE = {
  pending: { icon: Clock, className: 'text-turmeric-800' },
  approved: { icon: CheckCircle2, className: 'text-leaf-800' },
  rejected: { icon: XCircle, className: 'text-rose-700' },
} as const

/** The owner's own requests and what happened to each one. Read-only. */
export function MyRequestsList({ requests }: { requests: MyListingRequest[] }) {
  if (requests.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-warmborder bg-canvas px-4 py-6 text-center text-sm text-ink-500">
        You have not sent any requests yet.
      </p>
    )
  }
  return (
    <ul className="divide-y divide-warmborder rounded-2xl border border-warmborder bg-white">
      {requests.map((request) => {
        const style = STATUS_STYLE[request.status]
        const Icon = style.icon
        return (
          <li key={request.id} className="space-y-1 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-semibold text-ink-900">{request.messName ?? 'Listing no longer shown'}</p>
              <span className="text-xs font-medium text-ink-500">{KIND_LABELS[request.kind]}</span>
            </div>
            <p className={'flex items-center gap-1.5 text-sm font-medium ' + style.className}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {requestStatusText(request.kind, request.status)}
            </p>
            {request.decisionNote ? <p className="text-sm leading-6 text-ink-700">Admin note: {request.decisionNote}</p> : null}
            <p className="text-xs text-ink-500">
              Sent {new Date(request.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
