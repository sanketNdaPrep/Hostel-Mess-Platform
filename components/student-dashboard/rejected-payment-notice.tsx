import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

export type RejectedSubscriptionNotice = {
  messId: string
  messName: string
  planName: string
  reason: string | null
}

/** Shown when a mess owner declined the student's latest payment request. The student can subscribe again. */
export function RejectedPaymentNotice({ notice }: { notice: RejectedSubscriptionNotice }) {
  return (
    <Card className="mb-9 border-rose-200 bg-rose-50/70 p-5 sm:p-6 motion-preset-fade motion-duration-200">
      <Badge variant="danger">Request declined</Badge>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-stone-950">{notice.messName} declined your request</h2>
      <p className="mt-1 text-sm leading-6 text-stone-700">Plan: {notice.planName}</p>
      <div className="mt-3 rounded-xl border border-rose-200/80 bg-white/80 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Reason from the mess owner</p>
        <p className="mt-1 break-words text-sm text-stone-900">{notice.reason ?? 'No reason was given.'}</p>
      </div>
      <p className="mt-3 text-xs leading-5 text-stone-600">If you already paid, contact the mess owner directly. You can send a new request after fixing the issue.</p>
      <Link
        href={'/student-dashboard/mess/' + notice.messId}
        className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90"
      >
        View mess and subscribe again <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Card>
  )
}
