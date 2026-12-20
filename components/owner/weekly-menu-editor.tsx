'use client'

import { useMemo, useState } from 'react'
import { Check, ImageOff, Save } from 'lucide-react'
import { saveMenuDay } from '@/app/owner-dashboard/photo-actions'
import { Button } from '@/components/ui/button'
import { Feedback, selectClass, useActionForm } from '@/components/owner/setup-shared'
import type { MediaMealType, MessMediaData } from '@/components/owner/mess-media-types'
import { normalizeDishName, parseMenuItems } from '@/lib/menu/dish-name'

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
]

const MEALS: { value: MediaMealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
]

function itemsFor(media: MessMediaData, day: number, meal: MediaMealType): string {
  return media.menu.find((entry) => entry.day === day && entry.meal === meal)?.items.join('\n') ?? ''
}

/** Each listed dish with a tick when the dish library has a picture for it. */
function DishChips({ text, pictureKeys }: { text: string; pictureKeys: Set<string> }) {
  const { items } = parseMenuItems(text)
  if (items.length === 0) return null
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Dishes and whether they have a picture">
      {items.map((item) => {
        const has = pictureKeys.has(normalizeDishName(item))
        return (
          <li
            key={item}
            className={
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ' +
              (has ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')
            }
          >
            {has ? <Check className="h-3 w-3" aria-hidden="true" /> : <ImageOff className="h-3 w-3" aria-hidden="true" />}
            {item}
            <span className="sr-only">{has ? ' has a picture' : ' has no picture'}</span>
          </li>
        )
      })}
    </ul>
  )
}

function DayForm({ media, day, pictureKeys }: { media: MessMediaData; day: number; pictureKeys: Set<string> }) {
  const { saving, result, submit } = useActionForm(saveMenuDay)
  const [values, setValues] = useState<Record<MediaMealType, string>>({
    breakfast: itemsFor(media, day, 'breakfast'),
    lunch: itemsFor(media, day, 'lunch'),
    dinner: itemsFor(media, day, 'dinner'),
  })
  const id = (name: string) => name + '-' + day + '-' + media.messId

  return (
    <form className="space-y-4" onSubmit={submit}>
      <input type="hidden" name="mess_id" value={media.messId} />
      <input type="hidden" name="day_of_week" value={day} />
      {MEALS.map((meal) => (
        <div key={meal.value}>
          <label htmlFor={id(meal.value)} className="mb-1.5 block text-sm font-semibold text-slate-700">
            {meal.label} <span className="font-normal text-slate-400">(one dish per line)</span>
          </label>
          <textarea
            id={id(meal.value)}
            name={meal.value}
            rows={3}
            value={values[meal.value]}
            onChange={(event) => setValues((current) => ({ ...current, [meal.value]: event.target.value }))}
            className={selectClass + ' h-auto'}
            placeholder={meal.value === 'lunch' ? 'Chole Bhature\nJeera Rice\nSalad' : 'Leave empty if you do not serve this meal'}
          />
          <DishChips text={values[meal.value]} pictureKeys={pictureKeys} />
        </div>
      ))}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-700">
        <input type="checkbox" name="every_day" className="h-5 w-5 rounded border-slate-300" />
        Use this menu for every day of the week
      </label>
      <Feedback result={result} />
      <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={saving}>
        <Save className="h-4 w-4" aria-hidden="true" />
        {saving ? 'Saving…' : 'Save this day'}
      </Button>
    </form>
  )
}

export function WeeklyMenuEditor({ media }: { media: MessMediaData }) {
  const [day, setDay] = useState(1)
  const pictureKeys = useMemo(() => new Set(media.dishes.map((dish) => dish.key)), [media.dishes])
  const daysWithMenu = useMemo(() => new Set(media.menu.map((entry) => entry.day)), [media.menu])

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Students see this menu on your mess page, opening on the meal that is being served now. A green tick means the dish has a picture in your dish pictures list.
      </p>
      <div role="group" aria-label="Day of the week" className="flex flex-wrap gap-1.5">
        {DAYS.map((entry) => (
          <button
            key={entry.value}
            type="button"
            aria-pressed={day === entry.value}
            onClick={() => setDay(entry.value)}
            className={
              'relative min-h-11 min-w-11 flex-1 rounded-lg border px-2 text-xs font-semibold transition sm:text-sm ' +
              (day === entry.value ? 'border-primary bg-primary text-primary-foreground' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')
            }
          >
            {entry.label}
            {daysWithMenu.has(entry.value) ? (
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500" aria-label="menu added" />
            ) : null}
          </button>
        ))}
      </div>
      <DayForm key={day} media={media} day={day} pictureKeys={pictureKeys} />
    </div>
  )
}
