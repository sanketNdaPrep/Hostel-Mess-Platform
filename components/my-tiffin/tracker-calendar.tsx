'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MEAL_LABEL, MealStatePill, TRACKER_STATE } from '@/components/my-tiffin/tracker-status'
import { formatDate } from '@/lib/discovery/format'
import { Button } from '@/components/ui/button'
import { DAY_CHOICES } from '@/lib/tracker/create-form'
import type { CalendarDay, CalendarMealState, MealType } from '@/lib/tracker/types'
import { cn } from '@/utils/cn'

/** Meals that can still be marked away: inside the plan and not already away. */
const MARKABLE: CalendarMealState[] = ['eaten', 'today', 'upcoming']

function describeDay(day: CalendarDay): string {
  if (day.meals.length === 0) return formatDate(day.date) + ': no meals'
  return formatDate(day.date) + ': ' + day.meals.map((meal) => MEAL_LABEL[meal.mealType] + ' ' + TRACKER_STATE[meal.state].label.toLowerCase()).join(', ')
}

/**
 * One month as a grid of whole weeks (Monday first). Tap a day to read its meals and any reason you gave.
 * `days` already holds every cell of the grid; days outside `month` are dimmed.
 */
export function TrackerCalendar({
  days,
  month,
  monthTitle,
  previousHref,
  nextHref,
  todayHref,
  initialSelected,
  onMarkAway,
}: {
  days: CalendarDay[]
  month: string
  monthTitle: string
  previousHref: string
  nextHref: string
  todayHref: string | null
  initialSelected: string | null
  /** When given, the day panel offers buttons to mark a meal (or the whole day) as away. */
  onMarkAway?: (date: string, meal: MealType | null) => void
}) {
  const [selected, setSelected] = useState<string | null>(initialSelected)
  const selectedDay = days.find((day) => day.date === selected) ?? null

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={previousHref}
          scroll={false}
          aria-label="Previous month"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-warmborder bg-white text-ink-700 no-underline hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="text-center">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink-950">{monthTitle}</h3>
          {todayHref ? (
            <Link href={todayHref} scroll={false} className="inline-flex min-h-11 items-center text-xs font-semibold text-brand-700 no-underline hover:text-brand-800">
              Back to this month
            </Link>
          ) : null}
        </div>
        <Link
          href={nextHref}
          scroll={false}
          aria-label="Next month"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-warmborder bg-white text-ink-700 no-underline hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      <div className="rounded-2xl border border-warmborder bg-white p-2">
        <div className="grid grid-cols-7 pb-1 text-center text-xs font-semibold text-ink-500" aria-hidden="true">
          {DAY_CHOICES.map((day) => <span key={day.value}>{day.short}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const inMonth = day.date.slice(0, 7) === month
            const isSelected = day.date === selected
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelected(isSelected ? null : day.date)}
                aria-pressed={isSelected}
                aria-label={describeDay(day)}
                className={cn(
                  'flex h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  inMonth ? 'text-ink-950' : 'text-ink-400',
                  isSelected ? 'border-ink-900 bg-canvas' : day.isToday ? 'border-brand-600 bg-brand-50' : 'border-transparent hover:bg-canvas',
                )}
              >
                <span className={cn('tabular-nums leading-none', day.isToday ? 'font-extrabold text-brand-700' : 'font-semibold')}>
                  {Number(day.date.slice(8, 10))}
                </span>
                <span aria-hidden="true" className="flex h-2 items-center gap-0.5">
                  {day.meals.map((meal) => (
                    <span key={meal.mealType} className={cn('block h-2 w-2 rounded-full border-[1.5px]', TRACKER_STATE[meal.state].dot, !inMonth && 'opacity-50')} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div aria-live="polite" className="min-h-[3.5rem] rounded-2xl border border-warmborder bg-white p-3">
        {selectedDay ? (
          <div className="space-y-2">
            <p className="text-sm font-bold text-ink-950">
              {DAY_CHOICES[selectedDay.weekday - 1].long}, {formatDate(selectedDay.date)}
            </p>
            {selectedDay.meals.length === 0 ? (
              <p className="text-sm text-ink-500">No meals this day.</p>
            ) : (
              <ul className="space-y-2">
                {selectedDay.meals.map((meal) => (
                  <li key={meal.mealType} className="flex flex-wrap items-center gap-2">
                    <MealStatePill meal={meal.mealType} state={meal.state} />
                    {meal.state === 'away' ? (
                      <span className="text-sm text-ink-700">{meal.reason ? 'Reason: ' + meal.reason : 'No reason given'}</span>
                    ) : null}
                    {onMarkAway && MARKABLE.indexOf(meal.state) !== -1 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="px-2 text-brand-700 hover:text-brand-800"
                        aria-label={(meal.state === 'eaten' ? 'I did not eat ' : 'Mark away: ') + MEAL_LABEL[meal.mealType]}
                        onClick={() => onMarkAway(selectedDay.date, meal.mealType)}
                      >
                        {meal.state === 'eaten' ? 'I didn’t eat this' : 'Mark away'}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {onMarkAway && selectedDay.meals.filter((meal) => MARKABLE.indexOf(meal.state) !== -1).length > 1 ? (
              <Button variant="outline" size="sm" onClick={() => onMarkAway(selectedDay.date, null)}>
                Mark the whole day away
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-ink-500">Tap a day to see its meals and any reason you gave.</p>
        )}
      </div>
    </div>
  )
}
