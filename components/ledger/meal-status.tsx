import { Check, Clock, Lock, Pause, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Visual states of one meal in the ledger. Icons and labels carry the meaning, not colour alone. */
export type MealStatus = 'served' | 'paused' | 'scheduled' | 'locked' | 'disputed'

/** `box` is the soft tile in the week grid. `swatch` is the same colour with a firmer border and fill for the small legend marks. */
type StatusStyle = { label: string; icon: LucideIcon; box: string; swatch: string }

export const MEAL_STATUS: Record<MealStatus, StatusStyle> = {
  served: { label: 'Served', icon: Check, box: 'border-leaf-200 bg-leaf-50 text-leaf-700', swatch: 'border-leaf-700 bg-leaf-100 text-leaf-800' },
  paused: { label: 'Paused', icon: Pause, box: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800', swatch: 'border-turmeric-700 bg-turmeric-100 text-turmeric-800' },
  scheduled: { label: 'Scheduled', icon: Clock, box: 'border-dashed border-stone-300 bg-white text-ink-500', swatch: 'border-dashed border-stone-500 bg-white text-ink-700' },
  locked: { label: 'Locked', icon: Lock, box: 'border-warmborder bg-[#F5F0E8] text-ink-500', swatch: 'border-stone-500 bg-stone-200 text-ink-700' },
  disputed: { label: 'Disputed', icon: TriangleAlert, box: 'border-brand-200 bg-brand-50 text-brand-700', swatch: 'border-brand-600 bg-brand-100 text-brand-700' },
}

export const MEAL_STATUS_ORDER: MealStatus[] = ['served', 'scheduled', 'paused', 'locked', 'disputed']

/** One square in the week grid. */
export function MealStatusCell({ status, className }: { status: MealStatus; className?: string }) {
  const { label, icon: Icon, box } = MEAL_STATUS[status]
  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className={cn('flex h-11 items-center justify-center rounded-xl border-[1.5px]', box, className)}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
    </div>
  )
}

/** Small mark used in legends. It carries the same icon as the week grid, so shape and colour both match the cells. */
export function MealStatusSwatch({ status }: { status: MealStatus }) {
  const { label, icon: Icon, swatch } = MEAL_STATUS[status]
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={cn('grid h-5 w-5 place-items-center rounded-md border-2', swatch)}>
        <Icon className="h-3 w-3" strokeWidth={3} />
      </span>
      {label}
    </span>
  )
}
