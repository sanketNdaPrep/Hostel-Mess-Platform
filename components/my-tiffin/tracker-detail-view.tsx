import Link from 'next/link'
import { ArrowLeft, CalendarDays, CircleDollarSign, Info, Store, UtensilsCrossed } from 'lucide-react'
import { ShareTracker } from '@/components/my-tiffin/share-tracker'
import { TrackerAwayManager, type AwayListItem } from '@/components/my-tiffin/tracker-away-manager'
import { TrackerWeek } from '@/components/my-tiffin/tracker-week'
import { StatTile } from '@/components/ui/stat-tile'
import { formatDate, formatInr } from '@/lib/discovery/format'
import { buildTrackerCalendar } from '@/lib/tracker/calendar'
import { buildShareText, whatsappShareUrl } from '@/lib/tracker/share-text'
import type { MealType } from '@/lib/tracker/types'
import type { TrackerOverview } from '@/lib/tracker/fetch'
import {
  monthGridRange,
  monthLabel,
  planSizeLabel,
  progressPercent,
  scheduleLabel,
  serviceTypeLabel,
  shiftMonth,
  weekRange,
} from '@/lib/tracker/view'

const MEAL_ORDER: readonly MealType[] = ['breakfast', 'lunch', 'dinner']

function detailHref(id: string, month: string): string {
  return '/student-dashboard/my-tiffin/' + id + '?month=' + month
}

/** The tracker page: numbers, this week, a month calendar and the list of days away. `today` is the server's IST date. */
export function TrackerDetailView({
  tracker,
  status,
  month,
  today,
}: {
  tracker: TrackerOverview
  status: string
  month: string
  today: string
}) {
  const { summary, input } = tracker
  const todayMonth = today.slice(0, 7)
  const grid = monthGridRange(month)
  const monthDays = buildTrackerCalendar(input, grid.gridFrom, grid.gridTo)
  const week = weekRange(today)
  const weekDays = buildTrackerCalendar(input, week.from, week.to)
  const percent = progressPercent(summary.eatenMeals, summary.mealsBought)
  const awayEntries: AwayListItem[] = input.away
    .flatMap((entry) => (entry.id ? [{ id: entry.id, fromDate: entry.fromDate, toDate: entry.toDate, mealType: entry.mealType, reason: entry.reason }] : []))
    .sort((a, b) => (a.fromDate < b.fromDate ? -1 : a.fromDate > b.fromDate ? 1 : 0))
  const shareText = buildShareText(tracker, today)
  const trackerMeals = MEAL_ORDER.filter((meal) => input.slots.some((slot) => slot.mealType === meal))

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <div>
        <Link
          href="/student-dashboard#my-tiffin"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
        </Link>
        <h1 className="mt-1 break-words font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">{tracker.messName}</h1>
        <p className="mt-1 text-sm leading-6 text-ink-700">
          {serviceTypeLabel(tracker.serviceType)} · {scheduleLabel(input.slots)} · {planSizeLabel(input.plan.planUnit, input.plan.planQuantity)} from{' '}
          {formatDate(input.plan.startDate)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warmborder bg-white px-3 py-1 text-xs font-semibold text-ink-700">
            <Info className="h-3.5 w-3.5" aria-hidden="true" /> Tracked by you, not verified by the mess
          </span>
          {tracker.messId ? (
            <Link
              href={'/student-dashboard/mess/' + tracker.messId}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-700 no-underline hover:text-brand-800"
            >
              <Store className="h-4 w-4" aria-hidden="true" /> View this mess
            </Link>
          ) : null}
        </div>
      </div>

      {status === 'ended' ? (
        <p role="status" className="rounded-xl border border-warmborder bg-white px-4 py-3 text-sm text-ink-700">This tracker has ended.</p>
      ) : null}
      {summary.phase === 'not_started' ? (
        <p role="status" className="rounded-xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
          Your plan has not started yet. It starts on {formatDate(input.plan.startDate)}.
        </p>
      ) : null}
      {summary.phase === 'finished' ? (
        <p role="status" className="rounded-xl border border-leaf-200 bg-leaf-50 px-4 py-3 text-sm text-leaf-700">
          Your plan finished on {summary.endDate ? formatDate(summary.endDate) : 'its last day'}.
        </p>
      ) : null}
      {!summary.projectionAvailable ? (
        <p role="status" className="rounded-xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
          We could not work out an end date for this plan, so the numbers below only cover the days so far.
        </p>
      ) : null}

      <section aria-labelledby="numbers-heading" className="space-y-3">
        <h2 id="numbers-heading" className="sr-only">Your numbers</h2>
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
            label="Plan ends"
            value={summary.endDate ? formatDate(summary.endDate) : '—'}
            note={
              summary.extendedByDays > 0 && summary.originalEndDate
                ? summary.extendedByDays + (summary.extendedByDays === 1 ? ' day' : ' days') + ' later than ' + formatDate(summary.originalEndDate) + ' because of skipped meals'
                : summary.daysLeft !== null && summary.phase !== 'finished'
                  ? summary.daysLeft + (summary.daysLeft === 1 ? ' day left' : ' days left')
                  : undefined
            }
          />
          <StatTile
            icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
            label="Meals left"
            value={summary.leftMeals === null ? '—' : String(summary.leftMeals)}
            note={summary.mealsBought !== null ? 'Out of ' + summary.mealsBought + ' in the plan' : undefined}
          />
          <StatTile
            icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
            label="Eaten (assumed)"
            value={String(summary.eatenMeals)}
            note="Meals before today you did not mark as away"
          />
          <StatTile
            icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
            label="Skipped"
            value={String(summary.skippedMeals)}
            note={summary.skippedUpcomingMeals > 0 ? summary.skippedUpcomingMeals + ' still coming up' : 'Marked as away'}
          />
          {summary.costPerMealMinor !== null ? (
            <StatTile
              icon={<CircleDollarSign className="h-5 w-5" aria-hidden="true" />}
              label="Each meal costs"
              value={formatInr(summary.costPerMealMinor)}
              note={input.plan.pricePaidMinor !== null ? 'You paid ' + formatInr(input.plan.pricePaidMinor) : undefined}
            />
          ) : null}
          {summary.skippedValueMinor !== null && summary.skippedMeals > 0 ? (
            <StatTile
              icon={<CircleDollarSign className="h-5 w-5" aria-hidden="true" />}
              label="Skipped meals are worth"
              value={formatInr(summary.skippedValueMinor)}
              note={input.plan.skipsExtendPlan ? 'Given back as extra days' : 'Not given back'}
            />
          ) : null}
        </div>

        {summary.mealsBought !== null ? (
          <div className="space-y-1.5 rounded-2xl border border-warmborder bg-white p-4">
            <div
              role="progressbar"
              aria-label="Meals eaten so far (assumed)"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2.5 overflow-hidden rounded-full bg-stone-200"
            >
              <div className="h-full rounded-full bg-leaf-700" style={{ width: percent + '%' }} />
            </div>
            <p className="text-xs text-ink-500">{summary.eatenMeals} of {summary.mealsBought} meals eaten (assumed)</p>
          </div>
        ) : null}
      </section>

      {weekDays.length > 0 && monthDays.length > 0 ? (
        <>
          <section aria-labelledby="week-heading" className="space-y-3">
            <h2 id="week-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">This week</h2>
            <TrackerWeek days={weekDays} />
          </section>

          <TrackerAwayManager
            trackerId={tracker.id}
            trackerStartDate={input.plan.startDate}
            today={today}
            meals={trackerMeals}
            active={status === 'active'}
            away={awayEntries}
            calendar={{
              days: monthDays,
              month,
              monthTitle: monthLabel(month),
              previousHref: detailHref(tracker.id, shiftMonth(month, -1)),
              nextHref: detailHref(tracker.id, shiftMonth(month, 1)),
              todayHref: month === todayMonth ? null : detailHref(tracker.id, todayMonth),
              initialSelected: monthDays.some((day) => day.date === today) ? today : null,
            }}
          />
        </>
      ) : (
        <p role="status" className="rounded-xl border border-warmborder bg-white px-4 py-3 text-sm text-ink-700">
          The calendar is not available for this tracker.
        </p>
      )}

      <ShareTracker text={shareText} whatsappUrl={whatsappShareUrl(shareText)} />

    </main>
  )
}
