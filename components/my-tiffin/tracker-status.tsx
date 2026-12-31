import { Check, CircleDot, CirclePause, Clock, Minus, type LucideIcon } from 'lucide-react'
import type { CalendarMealState } from '@/lib/tracker/types'
import { cn } from '@/utils/cn'

/** How each meal state looks. Icons and words carry the meaning, never colour alone. */
type StateStyle = { label: string; icon: LucideIcon; box: string; dot: string }

export const TRACKER_STATE: Record<CalendarMealState, StateStyle> = {
  eaten: { label: 'Eaten (assumed)', icon: Check, box: 'border-leaf-200 bg-leaf-50 text-leaf-700', dot: 'border-leaf-700 bg-leaf-700' },
  today: { label: 'Today', icon: CircleDot, box: 'border-brand-600 bg-brand-50 text-brand-700', dot: 'border-brand-600 bg-brand-600' },
  upcoming: { label: 'Coming up', icon: Clock, box: 'border-dashed border-stone-300 bg-white text-ink-500', dot: 'border-dashed border-stone-500 bg-white' },
  away: { label: 'Away', icon: CirclePause, box: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800', dot: 'border-turmeric-700 bg-turmeric-700' },
  before: { label: 'Before your plan', icon: Minus, box: 'border-warmborder bg-[#F5F0E8] text-ink-500', dot: 'border-transparent bg-transparent' },
  after: { label: 'After your plan ends', icon: Minus, box: 'border-warmborder bg-[#F5F0E8] text-ink-500', dot: 'border-transparent bg-transparent' },
}

/** States shown in the legend (before and after read as "nothing here" and need no key). */
export const LEGEND_STATES: CalendarMealState[] = ['eaten', 'today', 'upcoming', 'away']

export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' } as const

/** A pill with the state's icon and the meal's name, used in the week view and the day panel. */
export function MealStatePill({ meal, state, className }: { meal: keyof typeof MEAL_LABEL; state: CalendarMealState; className?: string }) {
  const { label, icon: Icon, box } = TRACKER_STATE[state]
  return (
    <span
      title={MEAL_LABEL[meal] + ': ' + label}
      className={cn('inline-flex min-h-9 items-center gap-1.5 rounded-xl border-[1.5px] px-2.5 text-xs font-semibold', box, className)}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      <span>{MEAL_LABEL[meal]}</span>
      <span className="sr-only">: {label}</span>
    </span>
  )
}

export function CalendarLegend() {
  return (
    <ul aria-label="What the marks mean" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-700">
      {LEGEND_STATES.map((state) => {
        const { label, icon: Icon, box } = TRACKER_STATE[state]
        return (
          <li key={state} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('grid h-5 w-5 place-items-center rounded-md border-2', box)}>
              <Icon className="h-3 w-3" strokeWidth={3} />
            </span>
            {label}
          </li>
        )
      })}
    </ul>
  )
}
