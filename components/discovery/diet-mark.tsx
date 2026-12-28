import { foodLabel } from '@/lib/discovery/format'
import type { FoodType } from '@/lib/discovery/types'
import { cn } from '@/utils/cn'

/** Square diet mark in the Indian packaged-food style: a dot in a box. Green for veg, red for non-veg. */
function Mark({ tone }: { tone: 'veg' | 'non_veg' }) {
  const colour = tone === 'veg' ? 'border-leaf-700 bg-leaf-700' : 'border-red-700 bg-red-700'
  const box = tone === 'veg' ? 'border-leaf-700' : 'border-red-700'
  return (
    <span aria-hidden="true" className={cn('grid h-3 w-3 place-items-center rounded-[3px] border-[1.5px] bg-white', box)}>
      <span className={cn('h-[5px] w-[5px] rounded-full', colour)} />
    </span>
  )
}

/** White pill showing the diet type with its mark. The word is always present, so colour is not the only signal. */
export function DietPill({ foodType, className }: { foodType: FoodType; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold leading-none text-ink-700 shadow-sm',
        className,
      )}
    >
      {foodType === 'veg' ? <Mark tone="veg" /> : null}
      {foodType === 'non_veg' ? <Mark tone="non_veg" /> : null}
      {foodType === 'both' ? (
        <>
          <Mark tone="veg" />
          <Mark tone="non_veg" />
        </>
      ) : null}
      {foodLabel(foodType)}
    </span>
  )
}

/** Small inline diet label for list rows. A diet read from the listing text (not entered by an owner) says so in its tooltip. */
export function DietInline({ foodType, inferred = false, className }: { foodType: FoodType; inferred?: boolean; className?: string }) {
  if (!foodType) return null
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-ink-700', className)}
      title={inferred ? 'Taken from the listing text, not confirmed by the mess' : undefined}
    >
      {foodType === 'veg' || foodType === 'both' ? <Mark tone="veg" /> : null}
      {foodType === 'non_veg' || foodType === 'both' ? <Mark tone="non_veg" /> : null}
      {foodLabel(foodType)}
    </span>
  )
}
