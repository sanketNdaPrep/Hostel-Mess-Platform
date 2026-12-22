'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Pause,
  Play,
  ShieldCheck,
  Utensils,
} from 'lucide-react'
import { toggleMealPauseForDashboard } from '@/app/student-dashboard/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export type WeeklyMealSlot = {
  key: string
  subscriptionId: string
  mealDate: string
  mealType: 'breakfast' | 'lunch' | 'dinner'
  mealLabel: string
  status:
    | 'no_service'
    | 'awaiting_schedule'
    | 'scheduled'
    | 'paused'
    | 'served'
    | 'not_served'
    | 'disputed'
    | 'finalized'
    | 'credited'
  cutoffTime: string | null
  canToggle: boolean
}

export type WeeklyMealDay = {
  key: string
  date: string
  label: string
  slots: WeeklyMealSlot[]
}

export type PendingSubscriptionNotice = {
  id: string
  messName: string
  planName: string
  startDate: string
  entitledMeals: number | null
  mealTypes: string[]
  priceMinor: number | null
  currencyCode: string | null
}

type StudentMealLedgerProps = {
  days: WeeklyMealDay[]
  hasSubscription: boolean
  hasConfiguredMeals: boolean
  pendingSubscription?: PendingSubscriptionNotice | null
  loadError?: boolean
}

function statusLabel(status: WeeklyMealSlot['status']): string {
  if (status === 'no_service') return 'No service'
  if (status === 'awaiting_schedule') return 'Awaiting schedule'
  if (status === 'paused') return 'Paused by you'
  if (status === 'served') return 'Marked served'
  if (status === 'not_served') return 'Not served · credited back'
  if (status === 'disputed') return 'Under review'
  if (status === 'finalized') return 'Finalized'
  if (status === 'credited') return 'Credited back'
  return 'Scheduled'
}

function statusVariant(status: WeeklyMealSlot['status']): 'success' | 'danger' | 'muted' | 'outline' | 'default' {
  if (status === 'served' || status === 'finalized' || status === 'credited') return 'success'
  if (status === 'paused') return 'muted'
  if (status === 'not_served' || status === 'disputed') return 'danger'
  if (status === 'no_service' || status === 'awaiting_schedule') return 'outline'
  return 'default'
}

function displayCutoff(value: string | null): string | null {
  if (!value) return null
  return value.slice(0, 5)
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function StudentMealLedger({
  days,
  hasSubscription,
  hasConfiguredMeals,
  pendingSubscription = null,
  loadError = false,
}: StudentMealLedgerProps) {
  const router = useRouter()
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ key: string; message: string; error: boolean } | null>(null)

  async function handleToggle(slot: WeeklyMealSlot) {
    if (!slot.canToggle || pendingKey) return
    setPendingKey(slot.key)
    setFeedback(null)

    const formData = new FormData()
    formData.set('subscription_id', slot.subscriptionId)
    formData.set('meal_date', slot.mealDate)
    formData.set('meal_type', slot.mealType)

    try {
      const result = await toggleMealPauseForDashboard(formData)
      if (result.success) {
        setFeedback({
          key: slot.key,
          message: slot.status === 'paused' ? 'Meal resumed successfully.' : 'Meal paused successfully.',
          error: false,
        })
        router.refresh()
      } else {
        setFeedback({ key: slot.key, message: result.message, error: true })
      }
    } catch {
      setFeedback({
        key: slot.key,
        message: 'The meal could not be updated. Please try again.',
        error: true,
      })
    } finally {
      setPendingKey(null)
    }
  }

  return (
    <section aria-labelledby="weekly-ledger-heading" className="mb-10">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Meal ledger
          </div>
          <h2 id="weekly-ledger-heading" className="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
            This week&apos;s meals
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Pause or resume a scheduled meal before the mess&apos;s cutoff.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          Cutoffs verified by the server
        </div>
      </div>

      {loadError ? (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Your meal ledger could not be loaded. Your subscription is still shown, but meal status and end-date projection may be unavailable.
        </p>
      ) : null}

      {pendingSubscription ? (
        <Card className="mb-4 border-amber-200 bg-amber-50/70 p-4 motion-preset-fade motion-duration-200 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-800">Payment reported</p>
              <h3 className="mt-1 text-base font-bold tracking-tight text-stone-950">{pendingSubscription.planName}</h3>
              <p className="mt-1 text-sm font-medium text-stone-700">{pendingSubscription.messName}</p>
              <p className="mt-2 text-sm leading-5 text-stone-600">
                You marked this payment as completed. The mess owner has not verified it yet. Your meal access and schedule will begin only after the owner confirms your payment.
              </p>
            </div>
            <Badge variant="outline" className="w-fit shrink-0 border-amber-300 bg-white text-amber-900">
              Awaiting owner verification
            </Badge>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-amber-200 pt-3 text-xs font-medium text-stone-600">
            <span>{pendingSubscription.entitledMeals ?? '—'} meals</span>
            <span>{pendingSubscription.mealTypes.length > 0 ? pendingSubscription.mealTypes.join(', ') : 'Meal types not specified'}</span>
            <span>Requested {formatDate(pendingSubscription.startDate)}</span>
            {pendingSubscription.priceMinor !== null ? (
              <span>{pendingSubscription.currencyCode === 'INR' || !pendingSubscription.currencyCode
                ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(pendingSubscription.priceMinor / 100)
                : pendingSubscription.currencyCode + ' ' + (pendingSubscription.priceMinor / 100).toFixed(2)}</span>
            ) : null}
          </div>
        </Card>
      ) : null}

      {!hasSubscription ? (
        <Card className="flex flex-col items-center px-6 py-10 text-center motion-preset-fade motion-duration-200">
          <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-600">
            <Utensils className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="font-semibold text-stone-900">{pendingSubscription ? 'Your meals are not active yet' : 'Your meal ledger starts with a subscription'}</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-stone-600">
            {pendingSubscription
              ? 'The weekly meal schedule will appear here as soon as the mess owner verifies your payment.'
              : 'Once you subscribe to a mess, scheduled breakfast, lunch, and dinner slots will appear here.'}
          </p>
        </Card>
      ) : !hasConfiguredMeals ? (
        <Card className="px-6 py-10 text-center motion-preset-fade motion-duration-200">
          <h3 className="font-semibold text-stone-900">No meal types configured</h3>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            Your subscription does not currently include a recognised meal type.
          </p>
        </Card>
      ) : days.every((day) => day.slots.length === 0) ? (
        <Card className="px-6 py-10 text-center motion-preset-fade motion-duration-200">
          <h3 className="font-semibold text-stone-900">No meal slots this week</h3>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            The mess has not generated meal schedule records for this week yet. Pause controls appear once a slot is scheduled.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {days.map((day) => (
            <Card key={day.key} className="overflow-hidden border-stone-200/80 bg-white motion-preset-fade motion-duration-200">
              <div className="border-b border-stone-100 px-4 py-3">
                <h3 className="text-sm font-bold text-stone-900">{day.label}</h3>
              </div>
              {day.slots.length === 0 ? (
                <p className="px-4 py-4 text-xs text-stone-400">No selected meals</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {day.slots.map((slot) => {
                    const cutoff = displayCutoff(slot.cutoffTime)
                    const isPending = pendingKey === slot.key
                    return (
                      <div key={slot.key} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-800">{slot.mealLabel}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <Badge variant={statusVariant(slot.status)}>{statusLabel(slot.status)}</Badge>
                            {cutoff && (slot.status === 'scheduled' || slot.status === 'paused') ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-stone-400">
                                <Clock3 className="h-3 w-3" aria-hidden="true" />
                                Cutoff {cutoff} IST
                              </span>
                            ) : null}
                          </div>
                          {feedback?.key === slot.key ? (
                            <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'mt-2 text-xs text-rose-700' : 'mt-2 text-xs text-emerald-700'}>
                              {feedback.message}
                            </p>
                          ) : null}
                          {!slot.canToggle && (slot.status === 'scheduled' || slot.status === 'paused') ? (
                            <p className="mt-1 text-[11px] text-stone-400">Past service dates cannot be changed.</p>
                          ) : null}
                        </div>

                        {slot.canToggle ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={slot.status === 'paused' ? 'outline' : 'secondary'}
                            className="min-h-11 shrink-0 gap-1.5"
                            disabled={Boolean(pendingKey)}
                            onClick={() => void handleToggle(slot)}
                            aria-label={(slot.status === 'paused' ? 'Resume ' : 'Pause ') + slot.mealLabel + ' for ' + day.label}
                          >
                            {slot.status === 'paused' ? (
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {isPending ? 'Saving…' : slot.status === 'paused' ? 'Resume' : 'Pause'}
                          </Button>
                        ) : slot.status === 'served' ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Meal marked served" />
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <p className="mt-3 text-xs leading-5 text-stone-400">
        Every pause or resume is checked against the mess&apos;s current cutoff on the server. A request submitted after cutoff is rejected without changing your ledger.
      </p>
    </section>
  )
}
