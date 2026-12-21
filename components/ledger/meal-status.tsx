import { Check, Clock, Lock, Pause, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Visual states of one meal in the ledger. Icons and labels carry the meaning, not colour alone. */
export type MealStatus = 'served' | 'paused' | 'scheduled' | 'locked' | 'disputed'

type StatusStyle = { label: string; icon: LucideIcon; box: string }

export const MEAL_STATUS: Record<MealStatus, StatusStyle> = {
  served: { label: 'Served', icon: Check, box: 'border-leaf-200 bg-leaf-50 text-leaf-700' },
  paused: { label: 'Paused', icon: Pause, box: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800' },
  scheduled: { label: 'Scheduled', icon: Clock, box: 'border-dashed border-stone-300 bg-white text-ink-500' },
  locked: { label: 'Locked', icon: Lock, box: 'border-warmborder bg-[#F5F0E8] text-ink-500' },
  disputed: { label: 'Disputed', icon: TriangleAlert, box: 'border-brand-200 bg-brand-50 text-brand-700' },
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

/** Small swatch used in legends. */
export function MealStatusSwatch({ status }: { status: MealStatus }) {
  const { label, box } = MEAL_STATUS[status]
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={cn('h-3.5 w-3.5 rounded-[5px] border-[1.5px]', box)} />
      {label}
    </span>
  )
}
