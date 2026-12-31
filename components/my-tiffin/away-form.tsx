'use client'

import { useState } from 'react'
import { addAwayAction, type AwayActionResult } from '@/app/student-dashboard/my-tiffin/away-actions'
import { RadioCard } from '@/components/my-tiffin/choice-chips'
import { MEAL_LABEL } from '@/components/my-tiffin/tracker-status'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/ui/submit-button'
import { AWAY_MAX_DAYS_AHEAD, AWAY_REASON_MAX_LENGTH, isAwayReasonRequired } from '@/lib/tracker/away-rules'
import { addDays } from '@/lib/tracker/dates'
import type { MealType } from '@/lib/tracker/types'

export interface AwayDraftState {
  fromDate: string
  toDate: string
  /** `all` or a meal type. */
  meal: string
  reason: string
}

const textareaClass =
  'flex min-h-24 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-ink-900 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'

/** The "mark away" form. The parent owns the draft so tapping a day in the calendar can fill it in. */
export function AwayForm({
  trackerId,
  trackerStartDate,
  today,
  meals,
  draft,
  onDraftChange,
}: {
  trackerId: string
  trackerStartDate: string
  today: string
  meals: MealType[]
  draft: AwayDraftState
  onDraftChange: (draft: AwayDraftState) => void
}) {
  const [result, setResult] = useState<AwayActionResult | null>(null)

  const effectiveTo = draft.toDate === '' ? draft.fromDate : draft.toDate
  const mealType: MealType | null = draft.meal === 'all' ? null : (meals.find((meal) => meal === draft.meal) ?? null)
  const reasonRequired =
    draft.fromDate !== '' && isAwayReasonRequired({ fromDate: draft.fromDate, toDate: effectiveTo, mealType: draft.meal === 'all' ? null : mealType }, today)

  async function submit(formData: FormData) {
    setResult(null)
    try {
      const response = await addAwayAction(formData)
      setResult(response)
      if (response.success) onDraftChange({ ...draft, reason: '' })
    } catch {
      setResult({ success: false, message: 'Something went wrong. Please try again.' })
    }
  }

  return (
    <form action={submit} noValidate className="space-y-5 rounded-2xl border border-warmborder bg-white p-4 sm:p-5">
      <input type="hidden" name="tracker_id" value={trackerId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="away-from" className="block text-sm font-semibold text-ink-950">First day</label>
          <Input
            id="away-from"
            name="from_date"
            type="date"
            value={draft.fromDate}
            min={trackerStartDate}
            max={addDays(today, AWAY_MAX_DAYS_AHEAD)}
            onChange={(event) => onDraftChange({ ...draft, fromDate: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="away-to" className="block text-sm font-semibold text-ink-950">
            Last day <span className="font-normal text-ink-500">(empty means one day)</span>
          </label>
          <Input
            id="away-to"
            name="to_date"
            type="date"
            value={draft.toDate}
            min={draft.fromDate || trackerStartDate}
            max={addDays(today, AWAY_MAX_DAYS_AHEAD)}
            onChange={(event) => onDraftChange({ ...draft, toDate: event.target.value })}
          />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink-950">Which meals?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <RadioCard name="meal" value="all" checked={draft.meal === 'all'} onChange={() => onDraftChange({ ...draft, meal: 'all' })} title="All meals" />
          {meals.map((meal) => (
            <RadioCard
              key={meal}
              name="meal"
              value={meal}
              checked={draft.meal === meal}
              onChange={() => onDraftChange({ ...draft, meal })}
              title={MEAL_LABEL[meal]}
            />
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <label htmlFor="away-reason" className="block text-sm font-semibold text-ink-950">
          Why? <span className="font-normal text-ink-500">{reasonRequired ? '(required for this)' : '(optional)'}</span>
        </label>
        <textarea
          id="away-reason"
          name="reason"
          value={draft.reason}
          maxLength={AWAY_REASON_MAX_LENGTH}
          onChange={(event) => onDraftChange({ ...draft, reason: event.target.value })}
          className={textareaClass}
          placeholder="For example, home for Diwali"
          aria-required={reasonRequired}
        />
        <p className="text-xs leading-5 text-ink-500">
          A reason is needed for a future date, for several days, or for all meals at once. One meal today or in the past needs none, so you
          can mark a meal you forgot.
        </p>
      </div>

      {result ? (
        <p
          role={result.success ? 'status' : 'alert'}
          className={result.success ? 'rounded-lg bg-leaf-50 px-3 py-2.5 text-sm text-leaf-700' : 'rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700'}
        >
          {result.message}
        </p>
      ) : null}

      <SubmitButton pendingText="Saving…" className="w-full sm:w-auto">Mark as away</SubmitButton>
    </form>
  )
}
