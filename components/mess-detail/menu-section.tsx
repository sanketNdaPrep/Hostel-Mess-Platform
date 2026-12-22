'use client'

import Image from 'next/image'
import { useState } from 'react'
import { Utensils } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { canOptimizeImage } from '@/lib/discovery/images'
import type { MealMoment, MenuMealType } from '@/lib/menu/current-meal'
import type { MenuCell } from '@/lib/menu/menu-cells'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const FULL_DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MEALS: { value: MenuMealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
]

export type MenuStart = { weekday: number; mealType: MenuMealType; moment: MealMoment }

const MOMENT_LABEL: Record<MealMoment, string> = {
  'serving-now': 'Serving now',
  'later-today': 'Next meal today',
  'another-day': 'Next meal',
}

function buttonClass(active: boolean): string {
  return (
    'relative min-h-11 min-w-11 flex-1 rounded-lg border px-1 text-xs font-semibold transition sm:text-sm ' +
    (active ? 'border-primary bg-primary text-primary-foreground' : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50')
  )
}

/**
 * Day and meal chooser for a mess menu. It opens on the meal the server picked (the one being served now, or the
 * next one) and shows each dish with the owner's picture when there is one, as plain text when there is not.
 * All times and the day come from the server, so the phone's clock never decides what "now" means.
 */
export function MenuSection({
  cells,
  start,
  todayWeekday,
  mealTimes,
}: {
  cells: MenuCell[]
  start: MenuStart | null
  todayWeekday: number
  /** "12:30 pm to 2:30 pm" per meal, already formatted; null when the owner set no time. */
  mealTimes: Record<MenuMealType, string | null>
}) {
  const [weekday, setWeekday] = useState(start?.weekday ?? todayWeekday)
  const [mealType, setMealType] = useState<MenuMealType>(start?.mealType ?? 'lunch')
  const cell = cells.find((item) => item.weekday === weekday && item.mealType === mealType)
  const dishes = cell?.dishes ?? []
  const isStart = start !== null && start.weekday === weekday && start.mealType === mealType
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const mealLabel = MEALS.find((meal) => meal.value === mealType)?.label ?? ''

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Day of the week" className="flex gap-1">
        {DAY_LABELS.map((label, index) => {
          const day = index + 1
          return (
            <button
              key={label}
              type="button"
              aria-pressed={weekday === day}
              aria-label={FULL_DAY_LABELS[index] + (day === todayWeekday ? ' (today)' : '')}
              onClick={() => setWeekday(day)}
              className={buttonClass(weekday === day)}
            >
              {label}
              {day === todayWeekday ? <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" /> : null}
            </button>
          )
        })}
      </div>

      <div role="group" aria-label="Meal" className="grid grid-cols-3 gap-1.5">
        {MEALS.map((meal) => (
          <button key={meal.value} type="button" aria-pressed={mealType === meal.value} onClick={() => setMealType(meal.value)} className={buttonClass(mealType === meal.value)}>
            {meal.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-stone-900">
            {FULL_DAY_LABELS[weekday - 1]} {mealLabel.toLowerCase()}
          </h3>
          {isStart && start ? <Badge variant="success">{MOMENT_LABEL[start.moment]}</Badge> : null}
          {mealTimes[mealType] ? <span className="text-xs text-stone-500">{mealTimes[mealType]}</span> : null}
        </div>

        {dishes.length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">
            The owner has not listed dishes for this meal yet.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {dishes.map((dish) => (
              <li key={dish.name} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                {dish.pictureUrl ? (
                  <div className="relative aspect-[4/3] bg-stone-100">
                    <Image
                      src={dish.pictureUrl}
                      alt={dish.name}
                      fill
                      unoptimized={!canOptimizeImage(dish.pictureUrl, supabaseUrl)}
                      sizes="(max-width: 640px) 50vw, 200px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <p className="flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-stone-800">
                  {dish.pictureUrl ? null : <Utensils className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                  <span className="min-w-0 break-words">{dish.name}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
