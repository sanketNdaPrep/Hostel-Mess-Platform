import { messInitial } from '@/lib/discovery/format'
import { cn } from '@/utils/cn'

/** Small initial tile for messes without a cover picture. Decorative only, and kept inside its own box so it never sits behind text. */
export function MessMonogram({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid select-none place-items-center rounded-2xl bg-white/10 font-display font-extrabold text-white/70',
        className
      )}
    >
      {messInitial(name)}
    </span>
  )
}
