'use client'

import { useState } from 'react'
import { AwayForm, type AwayDraftState } from '@/components/my-tiffin/away-form'
import { RemoveAwayButton } from '@/components/my-tiffin/remove-away-button'
import { TrackerCalendar } from '@/components/my-tiffin/tracker-calendar'
import { CalendarLegend, MEAL_LABEL } from '@/components/my-tiffin/tracker-status'
import { formatDate } from '@/lib/discovery/format'
import type { CalendarDay, MealType } from '@/lib/tracker/types'

export interface AwayListItem {
  id: string
  fromDate: string
  toDate: string
  mealType: MealType | null
  reason: string | null
}

function awayDates(from: string, to: string): string {
  return from === to ? formatDate(from) : formatDate(from) + ' to ' + formatDate(to)
}

const headingClass = 'font-display text-xl font-extrabold tracking-tight text-ink-950'

/**
 * The interactive half of the tracker page: the month calendar, the "mark away" form and the list of
 * days away. They share one draft so tapping a meal in the calendar fills in the form.
 */
export function TrackerAwayManager({
  trackerId,
  trackerStartDate,
  today,
  meals,
  active,
  away,
  calendar,
}: {
  trackerId: string
  trackerStartDate: string
  today: string
  meals: MealType[]
  active: boolean
  away: AwayListItem[]
  calendar: {
    days: CalendarDay[]
    month: string
    monthTitle: string
    previousHref: string
    nextHref: string
    todayHref: string | null
    initialSelected: string | null
  }
}) {
  const [draft, setDraft] = useState<AwayDraftState>({ fromDate: today < trackerStartDate ? trackerStartDate : today, toDate: '', meal: meals[0] ?? 'all', reason: '' })

  function prefill(date: string, meal: MealType | null) {
    setDraft({ fromDate: date, toDate: '', meal: meal ?? 'all', reason: '' })
    const heading = document.getElementById('away-form-heading')
    if (heading) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  }

  return (
    <>
      <section aria-labelledby="calendar-heading" className="space-y-3">
        <h2 id="calendar-heading" className={headingClass}>Calendar</h2>
        <CalendarLegend />
        <TrackerCalendar
          key={calendar.month}
          days={calendar.days}
          month={calendar.month}
          monthTitle={calendar.monthTitle}
          previousHref={calendar.previousHref}
          nextHref={calendar.nextHref}
          todayHref={calendar.todayHref}
          initialSelected={calendar.initialSelected}
          onMarkAway={active ? prefill : undefined}
        />
      </section>

      {active ? (
        <section aria-labelledby="away-form-heading" className="space-y-3">
          <h2 id="away-form-heading" className={headingClass + ' scroll-mt-20'}>Mark days away</h2>
          <p className="text-sm leading-6 text-ink-700">
            Skipped a meal or going away? Mark it here. If your mess gives skipped meals back, your end date moves for you.
          </p>
          <AwayForm trackerId={trackerId} trackerStartDate={trackerStartDate} today={today} meals={meals} draft={draft} onDraftChange={setDraft} />
        </section>
      ) : null}

      <section aria-labelledby="away-heading" className="space-y-3">
        <h2 id="away-heading" className={headingClass}>Days you were away</h2>
        {away.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-warmborder bg-white px-4 py-5 text-sm leading-6 text-ink-700">
            Nothing marked yet. Every meal before today counts as eaten (assumed) unless you mark it here.
          </p>
        ) : (
          <ul className="divide-y divide-warmborder overflow-hidden rounded-2xl border border-warmborder bg-white">
            {away.map((entry) => {
              const dates = awayDates(entry.fromDate, entry.toDate)
              const meal = entry.mealType ? MEAL_LABEL[entry.mealType] : 'All meals'
              return (
                <li key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-ink-950">{dates}</p>
                    <p className="break-words text-sm text-ink-700">
                      {meal}
                      {entry.reason ? ' · ' + entry.reason : ''}
                    </p>
                  </div>
                  {active ? <RemoveAwayButton trackerId={trackerId} awayId={entry.id} label={dates + ', ' + meal} /> : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
