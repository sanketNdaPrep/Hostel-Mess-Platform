import type { StatusLabel, StatusTone } from '@/lib/profile/student-profile'
import { cn } from '@/utils/cn'

const TONE: Record<StatusTone, string> = {
  good: 'border-leaf-200 bg-leaf-50 text-leaf-800',
  wait: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800',
  bad: 'border-rose-200 bg-rose-50 text-rose-800',
  neutral: 'border-warmborder bg-canvas text-ink-700',
}

/** Small coloured status pill. The text always says the status, so colour is never the only signal. */
export function StatusChip({ status, className }: { status: StatusLabel; className?: string }) {
  return (
    <span className={cn('inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold', TONE[status.tone], className)}>
      {status.label}
    </span>
  )
}
