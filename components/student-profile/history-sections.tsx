import Link from 'next/link'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { ProfileDispute, ProfilePayment } from '@/lib/profile/fetch-student-profile'
import { disputeStatusLabel, formatIstDate, mealTypesLabel, subscriptionStatusLabel } from '@/lib/profile/student-profile'
import { StatusChip } from '@/components/student-profile/status-chip'

/** Every plan request the student has made, newest first, with its price and what happened to it. */
export function PaymentHistory({ payments }: { payments: ProfilePayment[] }) {
  return (
    <section id="payments" aria-labelledby="payments-heading" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="payments-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Payment requests</h2>
        <p className="mt-1 text-sm text-ink-500">HostelMess never handles your money. You pay the mess owner directly by UPI; amounts here are the plan prices.</p>
      </div>
      {payments.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-warmborder bg-white p-6 text-center text-sm text-ink-500">
          No requests yet. When you subscribe to a mess it is listed here.
        </div>
      ) : (
        <ul className="divide-y divide-warmborder overflow-hidden rounded-3xl border border-warmborder bg-white shadow-sm">
          {payments.map((payment) => (
            <li key={payment.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink-950">{payment.messName}</p>
                <p className="text-sm text-ink-700">{payment.planName}</p>
                <p className="mt-0.5 text-xs text-ink-500">Requested {formatIstDate(payment.requestedAt)}</p>
                {payment.status === 'rejected' && payment.rejectionReason ? (
                  <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                    Reason from the owner: {payment.rejectionReason}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                <p className="font-display text-lg font-extrabold tracking-tight text-ink-950">
                  {payment.priceMinor !== null && (payment.currencyCode ?? 'INR') === 'INR' ? formatInr(payment.priceMinor) : '—'}
                </p>
                <StatusChip status={subscriptionStatusLabel(payment.status)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Disputes about this student's meals. A resolution only ever adds a correction to the ledger. */
export function DisputeList({ disputes }: { disputes: ProfileDispute[] }) {
  return (
    <section id="disputes" aria-labelledby="disputes-heading" className="grid scroll-mt-4 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="disputes-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Disputes</h2>
        <Link
          href="/student-dashboard/disputes"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          See status and decisions
        </Link>
      </div>
      {disputes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-warmborder bg-white p-6 text-center text-sm text-ink-500">
          No disputes. If a meal never reached you, report it from your dashboard within 48 hours. If a meal you paused is marked served, a dispute opens by itself and appears here.
        </div>
      ) : (
        <ul className="grid gap-3">
          {disputes.map((dispute) => (
            <li key={dispute.id} className="flex flex-col gap-2 rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink-950">
                    {dispute.mealType ? mealTypesLabel([dispute.mealType]) || 'Meal' : 'Meal'}
                    {dispute.mealDate ? ' on ' + formatDate(dispute.mealDate) : ''}
                  </p>
                  <p className="text-sm text-ink-700">{dispute.messName}</p>
                </div>
                <StatusChip status={disputeStatusLabel(dispute.status)} />
              </div>
              <p className="line-clamp-3 text-sm leading-6 text-ink-700">{dispute.reason}</p>
              {dispute.resolutionNotes ? (
                <p className="rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2 text-sm text-leaf-800">Decision: {dispute.resolutionNotes}</p>
              ) : null}
              <p className="text-xs text-ink-500">
                Opened {formatIstDate(dispute.createdAt)}
                {dispute.resolvedAt ? ' · closed ' + formatIstDate(dispute.resolvedAt) : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
