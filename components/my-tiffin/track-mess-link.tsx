import Link from 'next/link'
import { NotebookPen } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/utils/cn'

/** Opens the "Track this mess" questions. Without a mess id it starts a custom mess. */
export function TrackMessLink({
  messId,
  variant = 'outline',
  label,
  className,
}: {
  messId?: string
  variant?: 'default' | 'outline' | 'secondary'
  label?: string
  className?: string
}) {
  const href = messId ? '/student-dashboard/my-tiffin/new?mess=' + encodeURIComponent(messId) : '/student-dashboard/my-tiffin/new'
  return (
    <Link href={href} className={cn(buttonVariants({ variant }), 'no-underline', className)}>
      <NotebookPen className="h-4 w-4" aria-hidden="true" />
      {label ?? (messId ? 'Track this mess' : 'Add my own mess')}
    </Link>
  )
}

/** A short card for places where a student may not find their mess: explains the calculator and links to it. */
export function CustomMessCard({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border border-warmborder bg-white p-4 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink-950">Can&apos;t find your mess?</p>
        <p className="mt-0.5 text-sm leading-6 text-ink-700">
          Add it yourself and track your meals, your days away and your end date. Only you can see it.
        </p>
      </div>
      <TrackMessLink variant="outline" label="Add my own mess" className="w-full shrink-0 sm:w-auto" />
    </div>
  )
}
