'use client'

import Link from 'next/link'
import { CircleCheck, Info } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatDate, formatInr } from '@/lib/discovery/format'
import type { TrackerSummary } from '@/lib/tracker/types'

/** Shown after a tracker is saved. Numbers come from the same maths the saved tracker uses. */
export function TrackerCreated({ messName, summary, onTrackAnother }: { messName: string; summary: TrackerSummary; onTrackAnother: () => void }) {
  return (
    <div role="status" className="space-y-5 rounded-3xl border border-leaf-200 bg-leaf-50 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <CircleCheck className="mt-0.5 h-6 w-6 shrink-0 text-leaf-700" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold tracking-tight text-ink-950">You are now tracking {messName}</h2>
          <p className="mt-1 text-sm leading-6 text-ink-700">
            Saved to your account. The calendar and marking the days you are away arrive in the next update.
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white px-3 py-2.5">
          <dt className="text-xs font-semibold text-ink-500">Plan ends</dt>
          <dd className="mt-0.5 text-base font-bold text-ink-950">{summary.endDate ? formatDate(summary.endDate) : 'Not available'}</dd>
        </div>
        <div className="rounded-2xl bg-white px-3 py-2.5">
          <dt className="text-xs font-semibold text-ink-500">Meals in the plan</dt>
          <dd className="mt-0.5 text-base font-bold tabular-nums text-ink-950">{summary.mealsBought ?? '—'}</dd>
        </div>
        {summary.costPerMealMinor !== null ? (
          <div className="col-span-2 rounded-2xl bg-white px-3 py-2.5">
            <dt className="text-xs font-semibold text-ink-500">Each meal costs you about</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums text-ink-950">{formatInr(summary.costPerMealMinor)}</dd>
          </div>
        ) : null}
      </dl>

      <p className="flex items-start gap-1.5 text-xs leading-5 text-ink-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Tracked by you, not verified by the mess.
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/student-dashboard" className={buttonVariants() + ' no-underline'}>
          Back to dashboard
        </Link>
        <Button variant="outline" onClick={onTrackAnother}>
          Track another
        </Button>
      </div>
    </div>
  )
}
