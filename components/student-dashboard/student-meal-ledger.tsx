'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  Clock3,
  Coffee,
  History,
  Moon,
  Pause,
  Play,
  ShieldCheck,
  Sun,
  TriangleAlert,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { toggleMealPauseForDashboard } from '@/app/student-dashboard/actions'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { MEAL_STATUS, MEAL_STATUS_ORDER, MealStatusSwatch, type MealStatus } from '@/components/ledger/meal-status'
import type { LedgerHistoryItem, HistoryTone } from '@/lib/ledger/history'
import type { ReportableMeal } from '@/lib/ledger/not-served'
import { ReportNotServed } from '@/components/student-dashboard/report-not-served'
import { cn } from '@/utils/cn'
import { staggerClass } from '@/lib/motion'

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
  /** Today's date in IST (YYYY-MM-DD) from the server. Used only to highlight and lock days. */
  today?: string | null
  /** Recent entries from the append-only ledger, newest first. */
  history?: LedgerHistoryItem[]
  /** Finished meals from the last three days that can be reported as not served (or show their outcome). */
  reportableMeals?: ReportableMeal[]
}

const MEAL_ICON: Record<WeeklyMealSlot['mealType'], LucideIcon> = {
  breakfast: Coffee,
  lunch: Sun,
  dinner: Moon,
}

type SlotVisual = { style: MealStatus; label: string }

/** Maps the stored slot state to the shared look. Icons and words carry the meaning, not colour alone. */
function slotVisual(slot: WeeklyMealSlot, isPast: boolean): SlotVisual {
  switch (slot.status) {
    case 'served':
    case 'finalized':
      return { style: 'served', label: 'Marked served' }
    case 'credited':
      return { style: 'served', label: 'Credited back' }
    case 'not_served':
      return { style: 'disputed', label: 'Not served · credited back' }
    case 'disputed':
      return { style: 'disputed', label: 'Under review' }
    case 'paused':
      return { style: 'paused', label: 'Paused by you' }
    case 'no_service':
      return { style: 'locked', label: 'No service' }
    case 'awaiting_schedule':
      return { style: 'locked', label: 'Awaiting schedule' }
    default:
      return isPast ? { style: 'locked', label: 'Locked' } : { style: 'scheduled', label: 'Scheduled' }
  }
}

function StatusChip({ visual, justChanged = false }: { visual: SlotVisual; justChanged?: boolean }) {
  const { icon: Icon, box } = MEAL_STATUS[visual.style]
  return (
    <span key={visual.label} className={cn('inline-flex min-h-6 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-bold', box, justChanged && 'motion-preset-pop motion-duration-300')}>
      <Icon className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
      {visual.label}
    </span>
  )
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

function formatShortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day, 12)),
  )
}

function formatStamp(utcTimestamp: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(utcTimestamp))
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

const HISTORY_TONE: Record<HistoryTone, string> = {
  served: 'border-leaf-200 bg-leaf-50 text-leaf-700',
  paused: 'border-turmeric-200 bg-turmeric-50 text-turmeric-800',
  disputed: 'border-brand-200 bg-brand-50 text-brand-700',
  neutral: 'border-warmborder bg-[#F5F0E8] text-ink-700',
}

type FeedbackState = { key: string; message: string; error: boolean } | null

type MealRowProps = {
  slot: WeeklyMealSlot
  dayLabel: string
  isPast: boolean
  pendingKey: string | null
  feedback: FeedbackState
  onToggle: (slot: WeeklyMealSlot) => void
}

function MealRow({ slot, dayLabel, isPast, pendingKey, feedback, onToggle }: MealRowProps) {
  const visual = slotVisual(slot, isPast)
  const cutoff = displayCutoff(slot.cutoffTime)
  const isPending = pendingKey === slot.key
  const MealIcon = MEAL_ICON[slot.mealType]
  const open = slot.status === 'scheduled' || slot.status === 'paused'

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#F5F0E8] text-ink-700" aria-hidden="true">
          <MealIcon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink-900">{slot.mealLabel}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusChip visual={visual} justChanged={feedback?.key === slot.key && !feedback.error} />
            {cutoff && open && !isPast ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-500">
                <Clock3 className="h-3 w-3" aria-hidden="true" />
                Pause until {cutoff} IST
              </span>
            ) : null}
          </div>
          {feedback?.key === slot.key ? (
            <p role={feedback.error ? 'alert' : 'status'} className={cn('mt-2 text-xs font-medium', feedback.error ? 'text-rose-700' : 'text-leaf-700')}>
              {feedback.message}
            </p>
          ) : null}
          {!slot.canToggle && open ? <p className="mt-1 text-xs text-ink-500">Past service dates cannot be changed.</p> : null}
        </div>
      </div>

      {slot.canToggle ? (
        <Button
          type="button"
          size="sm"
          variant={slot.status === 'paused' ? 'default' : 'outline'}
          className="min-h-11 shrink-0 gap-1.5"
          disabled={Boolean(pendingKey)}
          onClick={() => onToggle(slot)}
          aria-label={(slot.status === 'paused' ? 'Resume ' : 'Pause ') + slot.mealLabel + ' for ' + dayLabel}
        >
          {slot.status === 'paused' ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
          {isPending ? 'Saving…' : slot.status === 'paused' ? 'Resume' : 'Pause'}
        </Button>
      ) : null}
    </div>
  )
}

export function StudentMealLedger({
  days,
  hasSubscription,
  hasConfiguredMeals,
  pendingSubscription = null,
  loadError = false,
  today = null,
  history = [],
  reportableMeals = [],
}: StudentMealLedgerProps) {
  const router = useRouter()
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<FeedbackState>(null)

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

  const todayDay = today ? days.find((day) => day.date === today && day.slots.length > 0) ?? null : null
  const otherDays = days.filter((day) => day !== todayDay)
  const underReview = days.reduce((count, day) => count + day.slots.filter((slot) => slot.status === 'disputed').length, 0)
  const hasSlots = !days.every((day) => day.slots.length === 0)

  return (
    <section aria-labelledby="weekly-ledger-heading" className="mb-10">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Meal ledger
          </div>
          <h2 id="weekly-ledger-heading" className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">
            Your meals this week
          </h2>
          <p className="mt-1 text-sm text-ink-500">Pause or resume a scheduled meal before the mess&apos;s cutoff.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-500">
          <ShieldCheck className="h-4 w-4 text-leaf-700" aria-hidden="true" />
          Cutoffs checked by the server
        </div>
      </div>

      {loadError ? (
        <p role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          Your meal ledger could not be loaded. Your subscription is still shown, but meal status and end-date projection may be unavailable.
        </p>
      ) : null}

      {underReview > 0 ? (
        <div role="status" className="mb-4 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3.5 motion-preset-fade motion-duration-200">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-brand-700">
              <TriangleAlert className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              {underReview === 1 ? '1 meal is under review' : underReview + ' meals are under review'}
            </p>
            <p className="mt-1 text-xs leading-5 text-ink-700">
              These meals were marked served after you paused them, or you reported that they were not served. Nothing is edited; a reviewer adds a correction entry to your history.
            </p>
          </div>
        </div>
      ) : null}

      {pendingSubscription ? (
        <Card className="mb-4 border-turmeric-200 bg-turmeric-50/70 p-4 shadow-none motion-preset-fade motion-duration-200 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-bold text-turmeric-800">Payment reported</p>
              <h3 className="mt-1 text-base font-bold tracking-tight text-ink-950">{pendingSubscription.planName}</h3>
              <p className="mt-1 text-sm font-medium text-ink-700">{pendingSubscription.messName}</p>
              <p className="mt-2 text-sm leading-5 text-ink-700">
                You marked this payment as completed. The mess owner has not verified it yet. Your meal access and schedule will begin only after the owner confirms your payment.
              </p>
            </div>
            <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-turmeric-200 bg-white px-3 py-1 text-xs font-bold text-turmeric-800">
              Awaiting owner verification
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-turmeric-200 pt-3 text-xs font-medium text-ink-700">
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
        <Card className="flex items-center gap-4 px-4 py-4 sm:px-5 motion-preset-fade motion-duration-200">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#F5F0E8] text-ink-700">
            <Utensils className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-ink-900">{pendingSubscription ? 'Your meals are not active yet' : 'Your meal ledger starts with a subscription'}</h3>
            <p className="mt-1 text-sm leading-5 text-ink-500">
              {pendingSubscription
                ? 'Your weekly schedule appears once the mess owner verifies your payment.'
                : 'After you subscribe, your breakfast, lunch and dinner slots appear here.'}
            </p>
          </div>
        </Card>
      ) : !hasConfiguredMeals ? (
        <Card className="px-5 py-6 text-center motion-preset-fade motion-duration-200">
          <h3 className="font-bold text-ink-900">No meal types configured</h3>
          <p className="mt-2 text-sm leading-6 text-ink-500">
            Your subscription does not currently include a recognised meal type.
          </p>
        </Card>
      ) : !hasSlots ? (
        <Card className="px-5 py-6 text-center motion-preset-fade motion-duration-200">
          <h3 className="font-bold text-ink-900">No meal slots this week</h3>
          <p className="mt-2 text-sm leading-6 text-ink-500">
            The mess has not generated meal schedule records for this week yet. Pause controls appear once a slot is scheduled.
          </p>
        </Card>
      ) : (
        <div className="space-y-5">
          {todayDay ? (
            <Card className="overflow-hidden border-brand-200 bg-white shadow-card motion-preset-fade motion-duration-200" aria-label={'Today, ' + todayDay.label}>
              <div className="flex items-center justify-between gap-3 border-b border-warmborder bg-brand-50 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 items-center rounded-full bg-brand-600 px-2.5 text-xs font-extrabold uppercase tracking-wider text-white">Today</span>
                  <h3 className="text-sm font-bold text-ink-900">{todayDay.label}</h3>
                </div>
                <span className="text-xs font-semibold text-ink-500">{todayDay.slots.length} {todayDay.slots.length === 1 ? 'meal' : 'meals'}</span>
              </div>
              <div className="divide-y divide-warmborder">
                {todayDay.slots.map((slot) => (
                  <MealRow key={slot.key} slot={slot} dayLabel={todayDay.label} isPast={false} pendingKey={pendingKey} feedback={feedback} onToggle={handleToggle} />
                ))}
              </div>
            </Card>
          ) : null}

          <div>
            <h3 className="mb-3 text-sm font-bold text-ink-500">{todayDay ? 'Rest of the week' : 'This week'}</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {otherDays.map((day, dayIndex) => {
                const isPast = today ? day.date < today : false
                return (
                  <Card key={day.key} className={cn('overflow-hidden border-warmborder bg-white shadow-card transition-shadow duration-200 hover:shadow-card-hover motion-preset-fade motion-duration-300', staggerClass(dayIndex), isPast && 'opacity-75')}>
                    <div className="flex items-center justify-between border-b border-warmborder px-4 py-3 sm:px-5">
                      <h4 className="text-sm font-bold text-ink-900">{day.label}</h4>
                      {isPast ? <span className="text-xs font-semibold text-ink-500">Past</span> : null}
                    </div>
                    {day.slots.length === 0 ? (
                      <p className="px-4 py-4 text-xs text-ink-500 sm:px-5">No selected meals</p>
                    ) : (
                      <div className="divide-y divide-warmborder">
                        {day.slots.map((slot) => (
                          <MealRow key={slot.key} slot={slot} dayLabel={day.label} isPast={isPast} pendingKey={pendingKey} feedback={feedback} onToggle={handleToggle} />
                        ))}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </div>

          <p className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-warmborder bg-white px-4 py-3 text-xs font-semibold text-ink-700" aria-label="What the colours mean">
            {MEAL_STATUS_ORDER.map((status) => (
              <MealStatusSwatch key={status} status={status} />
            ))}
          </p>
        </div>
      )}

      {hasSubscription ? <ReportNotServed meals={reportableMeals} today={today} /> : null}

      {hasSubscription ? (
        <div id="history" data-nav-section className="mt-8">
          <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-bold text-primary">
                <History className="h-4 w-4" aria-hidden="true" />
                Ledger history
              </div>
              <h3 className="text-xl font-extrabold tracking-tight text-ink-950">What happened to your meals</h3>
            </div>
            <p className="text-xs font-medium text-ink-500">Entries are only ever added, never edited.</p>
          </div>
          {history.length === 0 ? (
            <Card className="px-6 py-8 text-center shadow-card">
              <p className="text-sm font-bold text-ink-900">Nothing here yet</p>
              <p className="mt-1 text-sm text-ink-500">When you pause or resume a meal, or the mess marks one served, it is recorded here.</p>
            </Card>
          ) : (
            <Card className="overflow-hidden border-warmborder shadow-card">
              <ol className="divide-y divide-warmborder">
                {history.map((item) => (
                  <li key={item.id} className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('inline-flex min-h-6 items-center rounded-full border-[1.5px] px-2.5 text-xs font-bold', HISTORY_TONE[item.tone])}>{item.tag}</span>
                        <span className="text-sm font-bold text-ink-900">{capitalise(item.mealType)} · {formatShortDate(item.mealDate)}</span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-ink-500">{item.detail}</p>
                    </div>
                    <time dateTime={item.createdAt} className="shrink-0 text-xs font-semibold text-ink-500">{formatStamp(item.createdAt)} IST</time>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      ) : null}

      <p className="mt-4 text-xs leading-5 text-ink-500">
        Every pause or resume is checked against the mess&apos;s current cutoff on the server. A request submitted after cutoff is rejected without changing your ledger.
      </p>
    </section>
  )
}
