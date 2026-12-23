import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { ProfilePlan } from '@/lib/profile/fetch-student-profile'
import { mealTypesLabel, subscriptionStatusLabel } from '@/lib/profile/student-profile'
import { StatusChip } from '@/components/student-profile/status-chip'

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={'min-w-0 rounded-2xl bg-canvas px-3 py-2.5 ' + (className ?? '')}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">{label}</p>
      <p className="mt-0.5 truncate text-base font-bold text-ink-950">{value}</p>
    </div>
  )
}

function PlanCard({ plan }: { plan: ProfilePlan }) {
  const summary = plan.summary
  const entitled = plan.entitledMeals
  const used = summary?.consumedMeals ?? 0
  const percent = summary && entitled && entitled > 0 ? Math.min(100, Math.round((used / entitled) * 100)) : 0
  const meals = mealTypesLabel(plan.mealTypes)

  return (
    <li className="flex flex-col gap-4 rounded-3xl border border-warmborder bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-ink-950">{plan.messName}</h3>
          {plan.messPlace ? (
            <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{plan.messPlace}</span>
            </p>
          ) : null}
        </div>
        <StatusChip status={subscriptionStatusLabel(plan.status)} />
      </div>

      <p className="text-sm text-ink-700">
        <span className="font-semibold text-ink-950">{plan.planName}</span>
        {meals ? ' · ' + meals : ''}
        {plan.priceMinor !== null && (plan.currencyCode ?? 'INR') === 'INR' ? ' · ' + formatInr(plan.priceMinor) : ''}
        {' · started ' + formatDate(plan.startDate)}
      </p>

      {summary && entitled ? (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-semibold text-ink-950">{used} of {entitled} meals used</span>
            <span className="text-ink-500">{percent}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuemin={0} aria-valuemax={entitled} aria-valuenow={Math.min(used, entitled)} aria-label="Meals used">
            <div className="progress-fill h-full rounded-full bg-brand-400" style={{ width: percent + '%' }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Left" value={summary.remainingMeals === null ? '—' : String(summary.remainingMeals)} />
            <Stat label="Paused" value={String(summary.pausedMeals)} />
            <Stat label="Ends about" value={summary.endDate ? formatDate(summary.endDate) : '—'} className="col-span-2 sm:col-span-1" />
          </div>
          {!summary.projectionAvailable ? (
            <p className="mt-2 text-xs leading-5 text-ink-500">The end date appears once the mess&apos;s meal times are set.</p>
          ) : null}
        </div>
      ) : (
        <p role="status" className="rounded-2xl border border-turmeric-200 bg-turmeric-50 px-3 py-2.5 text-sm text-turmeric-800">
          Meal counts and the end date could not be loaded right now. Please refresh in a moment.
        </p>
      )}

      <Link
        href={'/student-dashboard/mess/' + plan.messId}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-brand-700 no-underline hover:text-brand-600"
      >
        View this mess <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </li>
  )
}

/** The plans the student can use right now, each with meals used, meals left and the calculated end date. */
export function PlansSection({ plans }: { plans: ProfilePlan[] }) {
  return (
    <section aria-labelledby="plans-heading" className="grid gap-3">
      <h2 id="plans-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Your plans</h2>
      {plans.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-warmborder bg-white p-6 text-center">
          <p className="font-semibold text-ink-950">No active plan yet</p>
          <p className="mt-1 text-sm text-ink-500">Once an owner confirms your payment, your plan and end date show up here.</p>
          <Link
            href="/student-dashboard"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white no-underline hover:brightness-95"
          >
            Find a mess
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {plans.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
        </ul>
      )}
    </section>
  )
}
