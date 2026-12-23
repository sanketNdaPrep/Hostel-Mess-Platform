import Link from 'next/link'
import { BadgeCheck, CircleDollarSign, Hourglass, MapPin, ShieldAlert, Star, Users } from 'lucide-react'
import { StatTile } from '@/components/ui/stat-tile'
import { StatusChip } from '@/components/student-profile/status-chip'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { OwnerProfileMess } from '@/lib/profile/fetch-owner-profile'
import { messStatusLabel, ratingText } from '@/lib/profile/owner-profile'
import { disputeStatusLabel, formatIstDate, mealTypesLabel } from '@/lib/profile/student-profile'

function inr(amountMinor: number): string {
  return formatInr(amountMinor)
}

function TrustLine({ mess }: { mess: OwnerProfileMess }) {
  const rating = ratingText(mess.ratingAverage, mess.reviewCount)
  if (mess.trust === 'verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-leaf-800">
        <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Verified · {rating}
      </span>
    )
  }
  if (rating) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-700">
        <Star className="h-4 w-4 text-brand-400" aria-hidden="true" /> {rating}
      </span>
    )
  }
  return <span className="text-sm text-ink-500">New mess · no reviews yet</span>
}

/** One mess: status, rating, the numbers that matter, students by plan, the student list and disputes. */
export function MessProfileSection({ mess }: { mess: OwnerProfileMess }) {
  const { summary } = mess
  const headingId = 'mess-' + mess.id
  return (
    <section aria-labelledby={headingId} className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-[28px] border border-warmborder bg-canvas/60 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="truncate font-display text-2xl font-extrabold tracking-tight text-ink-950">{mess.name}</h2>
          {mess.address ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{mess.address}</span>
            </p>
          ) : null}
          <div className="mt-2"><TrustLine mess={mess} /></div>
        </div>
        <StatusChip status={messStatusLabel(mess.status)} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={<Users className="h-5 w-5" aria-hidden="true" />} label="Students" value={String(summary.currentStudents)} note="With a plan in use" />
        <StatTile
          icon={<Hourglass className="h-5 w-5" aria-hidden="true" />}
          label="Pending payments"
          value={String(summary.pendingCount)}
          note={summary.pendingCount > 0 ? inr(summary.pendingTotalMinor) + ' waiting for you' : 'Nothing waiting'}
        />
        <StatTile
          icon={<CircleDollarSign className="h-5 w-5" aria-hidden="true" />}
          label="Payments confirmed"
          value={inr(summary.confirmedTotalMinor)}
          note={summary.confirmedCount + (summary.confirmedCount === 1 ? ' plan' : ' plans') + ' you confirmed' + (summary.skippedOtherCurrency ? ' (other currencies not added)' : '')}
        />
        <StatTile
          icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}
          label="Open disputes"
          value={String(mess.openDisputes)}
          note={mess.openDisputes > 0 ? 'Waiting for a decision' : 'Nothing waiting'}
        />
      </div>
      <p className="-mt-1 text-xs leading-5 text-ink-500">
        HostelMess never handles money. Confirmed payments are the plan prices you confirmed after the student paid you by UPI.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-950">Students by plan</h3>
          {summary.plans.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-warmborder bg-canvas px-4 py-5 text-center text-sm text-ink-500">
              No students yet. Plans appear here once you confirm a payment.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-warmborder">
              {summary.plans.map((plan) => (
                <li key={plan.planName} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 break-words font-semibold text-ink-950">{plan.planName}</span>
                  <span className="shrink-0 text-sm text-ink-700">
                    {plan.students} {plan.students === 1 ? 'student' : 'students'} · {inr(plan.totalMinor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-950">Mess details</h3>
          <dl className="mt-3 grid gap-2.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-ink-500">UPI ID</dt><dd className="min-w-0 truncate font-semibold text-ink-950">{mess.upiId ?? 'Not set'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Phone</dt><dd className="font-semibold text-ink-950">{mess.phoneNumber ?? 'Not set'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Food</dt><dd className="font-semibold text-ink-950">{mess.foodType ? mess.foodType.replace(/_/g, ' ') : 'Not set'}</dd></div>
          </dl>
          <Link
            href="/owner-dashboard"
            className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 no-underline hover:text-brand-600"
          >
            Edit details on the dashboard
          </Link>
        </div>
      </div>

      <div className="rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-950">Your students</h3>
        {mess.students.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-warmborder bg-canvas px-4 py-5 text-center text-sm text-ink-500">
            No students with a plan in use yet.
          </p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-warmborder">
              {mess.students.map((student) => (
                <li key={student.subscriptionId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink-950">{student.name}</p>
                    <p className="text-sm text-ink-500">{student.planName} · started {formatDate(student.startDate)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {student.priceMinor !== null && (student.currencyCode ?? 'INR') === 'INR' ? (
                      <span className="text-sm font-semibold text-ink-700">{inr(student.priceMinor)}</span>
                    ) : null}
                    {student.status === 'paused' ? (
                      <span className="rounded-full border border-turmeric-200 bg-turmeric-50 px-2.5 py-0.5 text-xs font-semibold text-turmeric-800">Paused</span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {summary.currentStudents > mess.students.length ? (
              <p className="mt-3 text-xs text-ink-500">Showing {mess.students.length} of {summary.currentStudents} students.</p>
            ) : null}
          </>
        )}
      </div>

      <div className="rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-5">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-950">Disputes</h3>
        {mess.disputes.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-warmborder bg-canvas px-4 py-5 text-center text-sm text-ink-500">
            No disputes. One opens by itself if you mark a paused meal as served.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {mess.disputes.map((dispute) => (
              <li key={dispute.id} className="flex flex-col gap-1.5 rounded-2xl bg-canvas p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 truncate font-semibold text-ink-950">
                    {dispute.studentName}
                    {dispute.mealType ? ' · ' + (mealTypesLabel([dispute.mealType]) || 'Meal') : ''}
                    {dispute.mealDate ? ' on ' + formatDate(dispute.mealDate) : ''}
                  </p>
                  <StatusChip status={disputeStatusLabel(dispute.status)} />
                </div>
                <p className="line-clamp-2 text-sm leading-6 text-ink-700">{dispute.reason}</p>
                <p className="text-xs text-ink-500">
                  Opened {formatIstDate(dispute.createdAt)}
                  {dispute.resolvedAt ? ' · closed ' + formatIstDate(dispute.resolvedAt) : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
