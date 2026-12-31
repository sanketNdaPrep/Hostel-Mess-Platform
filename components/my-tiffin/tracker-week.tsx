import { MealStatePill } from '@/components/my-tiffin/tracker-status'
import type { CalendarDay } from '@/lib/tracker/types'
import { DAY_CHOICES } from '@/lib/tracker/create-form'
import { cn } from '@/utils/cn'

function dayNumber(date: string): string {
  return String(Number(date.slice(8, 10)))
}

/** This week, one row per day. A day with no meals is the student's weekly off. */
export function TrackerWeek({ days }: { days: CalendarDay[] }) {
  return (
    <ol className="divide-y divide-warmborder overflow-hidden rounded-2xl border border-warmborder bg-white">
      {days.map((day) => (
        <li key={day.date} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5', day.isToday && 'bg-brand-50/60')}>
          <div className="w-14 shrink-0">
            <p className={cn('text-sm font-bold', day.isToday ? 'text-brand-700' : 'text-ink-950')}>{DAY_CHOICES[day.weekday - 1].short}</p>
            <p className="text-xs text-ink-500">{dayNumber(day.date)}{day.isToday ? ' · Today' : ''}</p>
          </div>
          {day.meals.length === 0 ? (
            <p className="text-xs text-ink-500">No meals this day</p>
          ) : (
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {day.meals.map((meal) => (
                <MealStatePill key={meal.mealType} meal={meal.mealType} state={meal.state} />
              ))}
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}
