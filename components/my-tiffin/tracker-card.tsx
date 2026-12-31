import Link from 'next/link'
import { ArrowRight, Info } from 'lucide-react'
import { formatDate } from '@/lib/discovery/format'
import type { TrackerOverview } from '@/lib/tracker/fetch'
import { planSizeLabel, progressPercent, scheduleLabel, serviceTypeLabel } from '@/lib/tracker/view'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-canvas px-3 py-2.5">
      <p className="text-xs font-semibold text-ink-500">{label}</p>
      <p className="mt-0.5 truncate text-base font-bold tabular-nums text-ink-950">{value}</p>
    </div>
  )
}

/** One tracker in the list. The whole card opens the tracker page. */
export function TrackerCard({ tracker }: { tracker: TrackerOverview }) {
  const { summary, input } = tracker
  const percent = progressPercent(summary.eatenMeals, summary.mealsBought)
  const plan = planSizeLabel(input.plan.planUnit, input.plan.planQuantity)

  let endValue = 'Not available'
  if (summary.endDate) endValue = formatDate(summary.endDate)
  let status: string | null = null
  if (summary.phase === 'not_started') status = 'Starts ' + formatDate(input.plan.startDate)
  if (summary.phase === 'finished') status = 'Plan finished'

  return (
    <li>
      <Link
        href={'/student-dashboard/my-tiffin/' + tracker.id}
        className="group flex min-h-11 flex-col gap-4 rounded-3xl border border-warmborder bg-white p-4 no-underline shadow-card transition-shadow hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg font-extrabold tracking-tight text-ink-950">{tracker.messName}</h3>
            <p className="mt-0.5 line-clamp-2 text-sm text-ink-500">
              {serviceTypeLabel(tracker.serviceType)} · {scheduleLabel(input.slots)} · {plan}
            </p>
          </div>
          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Fact label="Plan ends" value={endValue} />
          <Fact label="Meals left" value={summary.leftMeals === null ? '—' : String(summary.leftMeals)} />
          <Fact label="Days left" value={summary.daysLeft === null ? '—' : String(summary.daysLeft)} />
        </div>

        {summary.mealsBought !== null ? (
          <div className="space-y-1.5">
            <div
              role="progressbar"
              aria-label="Meals eaten so far (assumed)"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 overflow-hidden rounded-full bg-stone-200"
            >
              <div className="h-full rounded-full bg-leaf-700" style={{ width: percent + '%' }} />
            </div>
            <p className="text-xs text-ink-500">
              {summary.eatenMeals} of {summary.mealsBought} meals eaten (assumed)
              {summary.skippedMeals > 0 ? ' · ' + summary.skippedMeals + ' skipped' : ''}
            </p>
          </div>
        ) : null}

        <p className="flex items-start gap-1.5 text-xs leading-5 text-ink-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {status ? status + ' · ' : ''}Tracked by you, not verified by the mess.
        </p>
      </Link>
    </li>
  )
}
