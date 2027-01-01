'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CircleCheck, Flag, LoaderCircle, TriangleAlert } from 'lucide-react'
import { raiseNotServedDisputeForDashboard } from '@/app/student-dashboard/actions'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  NOT_SERVED_REASON_MAX_LENGTH,
  NOT_SERVED_REASON_MIN_LENGTH,
  normalizeNotServedReason,
  type ReportableMeal,
  type ReportableMealState,
} from '@/lib/ledger/not-served'

const MEAL_LABEL: Record<ReportableMeal['mealType'], string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }

function formatDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day, 12)),
  )
}

const STATE_TEXT: Record<Exclude<ReportableMealState, 'can_report'>, string> = {
  reported: 'Reported · under review',
  resolved: 'Reviewed · correction added to your history',
  credited: 'The mess marked it not served · credited back',
  settled: 'Counted as eaten',
}

/**
 * "Didn't get a meal?": finished meals from the last three days that the student can still report.
 * The server and database repeat every rule (meal over, paused, already settled, 48-hour window).
 */
export function ReportNotServed({ meals, today }: { meals: ReportableMeal[]; today: string | null }) {
  const router = useRouter()
  const [target, setTarget] = useState<ReportableMeal | null>(null)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const check = normalizeNotServedReason(reason)

  if (meals.length === 0) return null

  function close() {
    if (isPending) return
    setTarget(null)
    setReason('')
    setMessage(null)
  }

  function submit() {
    if (!target) return
    if (!check.valid) {
      setMessage(check.message)
      return
    }
    setMessage(null)
    const formData = new FormData()
    formData.set('subscription_id', target.subscriptionId)
    formData.set('meal_date', target.mealDate)
    formData.set('meal_type', target.mealType)
    formData.set('reason', check.reason)
    startTransition(async () => {
      try {
        const result = await raiseNotServedDisputeForDashboard(formData)
        if (result.success) {
          setNotice(
            (result.alreadyOpen ? 'You had already reported ' : 'Your report was sent for ') +
              MEAL_LABEL[target.mealType].toLowerCase() +
              (result.alreadyOpen ? '. It is still under review.' : ' on ' + formatDay(target.mealDate) + '. A reviewer will look at it.'),
          )
          setTarget(null)
          setReason('')
          router.refresh()
        } else {
          setMessage(result.message)
        }
      } catch {
        setMessage('We could not send your report. Check your connection and try again.')
      }
    })
  }

  return (
    <div id="not-served" className="mt-8 scroll-mt-4">
      <div className="mb-3">
        <div className="mb-1 flex items-center gap-2 text-xs font-bold text-primary">
          <Flag className="h-4 w-4" aria-hidden="true" />
          Problem with a meal
        </div>
        <h3 className="text-xl font-extrabold tracking-tight text-ink-950">Didn&apos;t get a meal?</h3>
        <p className="mt-1 text-sm text-ink-500">
          You can report a finished meal for up to 48 hours after its day ends. If it is upheld, the meal is credited back. Meals you paused are not listed.
        </p>
        <Link
          href="/student-dashboard/disputes"
          className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          See my reports and their status
        </Link>
      </div>

      {notice ? (
        <p role="status" className="mb-3 flex items-start gap-2 rounded-2xl border border-leaf-200 bg-leaf-50 px-4 py-3 text-sm text-leaf-700">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      ) : null}

      <Card className="overflow-hidden border-warmborder shadow-card">
        <ul className="divide-y divide-warmborder">
          {meals.map((meal) => (
            <li key={meal.key} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink-900">
                  {MEAL_LABEL[meal.mealType]} · {formatDay(meal.mealDate)}
                  {meal.mealDate === today ? <span className="ml-2 text-xs font-semibold text-ink-500">Today</span> : null}
                </p>
                {meal.state === 'can_report' ? (
                  <p className="mt-0.5 text-xs text-ink-500">Report by the end of {formatDay(meal.lastDay)} (IST)</p>
                ) : (
                  <p className="mt-0.5 text-xs font-medium text-ink-700">{STATE_TEXT[meal.state]}</p>
                )}
              </div>
              {meal.state === 'can_report' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 shrink-0 gap-1.5"
                  onClick={() => {
                    setNotice(null)
                    setTarget(meal)
                  }}
                  aria-label={"I wasn't served " + MEAL_LABEL[meal.mealType].toLowerCase() + ' on ' + formatDay(meal.mealDate)}
                >
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  I wasn&apos;t served
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      <Dialog open={target !== null} onOpenChange={(next) => (next ? undefined : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {target ? "You weren't served " + MEAL_LABEL[target.mealType].toLowerCase() + ' on ' + formatDay(target.mealDate) + '?' : ''}
            </DialogTitle>
            <DialogDescription>
              Tell the reviewer what happened. Nothing in your history is changed: the report is added as a new entry, and if it is upheld the meal is credited back to you.
            </DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="not-served-reason" className="text-sm font-medium text-ink-900">What happened?</label>
            <textarea
              id="not-served-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={NOT_SERVED_REASON_MAX_LENGTH}
              rows={4}
              disabled={isPending}
              placeholder="For example: I reached at 1 pm and the mess was closed."
              aria-describedby="not-served-help"
              className="mt-1.5 flex w-full rounded-lg border border-warmborder bg-white px-3 py-2 text-base text-ink-900 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            />
            <p id="not-served-help" className="mt-1 text-xs text-ink-500">
              {NOT_SERVED_REASON_MIN_LENGTH} to {NOT_SERVED_REASON_MAX_LENGTH} characters · {reason.length}/{NOT_SERVED_REASON_MAX_LENGTH}
            </p>
            {message ? <p role="alert" className="mt-2 text-xs text-rose-700">{message}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" disabled={isPending} onClick={close}>
              Cancel
            </Button>
            <Button type="button" className="min-h-11" disabled={isPending || !check.valid} onClick={submit}>
              {isPending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
              {isPending ? 'Sending…' : 'Send report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
