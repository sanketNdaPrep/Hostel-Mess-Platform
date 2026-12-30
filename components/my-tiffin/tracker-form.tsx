'use client'

import { useActionState, useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarDays, Info, Store } from 'lucide-react'
import { CheckChip, FieldGroup, RadioCard } from '@/components/my-tiffin/choice-chips'
import { TrackerCreated } from '@/components/my-tiffin/tracker-created'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/ui/submit-button'
import { createTrackerAction, type CreateTrackerState } from '@/app/student-dashboard/my-tiffin/actions'
import { formatDate } from '@/lib/discovery/format'
import {
  DAY_CHOICES,
  MEAL_CHOICES,
  PLAN_UNIT_LABELS,
  SERVICE_TYPE_LABELS,
  TRACKER_LIMITS,
  parseTrackerForm,
  trackerStartDateRange,
  type RawTrackerForm,
  type TrackerServiceType,
} from '@/lib/tracker/create-form'
import { calculateTrackerSummary } from '@/lib/tracker/summary'
import type { TrackerPlanUnit } from '@/lib/tracker/types'

const IDLE: CreateTrackerState = { status: 'idle' }

const DAY_PRESETS: readonly { label: string; days: number[] }[] = [
  { label: 'Every day', days: [1, 2, 3, 4, 5, 6, 7] },
  { label: 'Monday to Saturday', days: [1, 2, 3, 4, 5, 6] },
  { label: 'Monday to Friday', days: [1, 2, 3, 4, 5] },
]

const DEFAULT_QUANTITY: Record<TrackerPlanUnit, string> = { meals: '60', days: '30', months: '1' }

function toggle<T>(list: T[], item: T, on: boolean): T[] {
  const without = list.filter((entry) => entry !== item)
  return on ? [...without, item] : without
}

/**
 * The question form for a new "My tiffin" tracker. `today` is the server's IST date; the preview
 * below the questions uses the same tested maths as the saved tracker, and the server checks
 * every answer again before saving.
 */
function TrackerFormInner({
  messId,
  messName,
  today,
  onTrackAnother,
}: {
  messId: string | null
  messName: string | null
  today: string
  onTrackAnother: () => void
}) {
  const [state, formAction] = useActionState(createTrackerAction, IDLE)
  const [customName, setCustomName] = useState('')
  const [serviceType, setServiceType] = useState<TrackerServiceType>('mess_dine_in')
  const [meals, setMeals] = useState<string[]>(['lunch', 'dinner'])
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7])
  const [startDate, setStartDate] = useState(today)
  const [planUnit, setPlanUnit] = useState<TrackerPlanUnit>('meals')
  const [planQuantity, setPlanQuantity] = useState(DEFAULT_QUANTITY.meals)
  const [skipsExtend, setSkipsExtend] = useState<'yes' | 'no'>('yes')
  const [price, setPrice] = useState('')

  const linked = messId !== null && messName !== null
  const raw: RawTrackerForm = useMemo(
    () => ({
      messId: linked ? messId : '',
      messName: linked ? '' : customName,
      serviceType,
      meals,
      days: days.map(String),
      startDate,
      planUnit,
      planQuantity,
      skipsExtendPlan: skipsExtend,
      price,
    }),
    [linked, messId, customName, serviceType, meals, days, startDate, planUnit, planQuantity, skipsExtend, price],
  )
  const parsed = useMemo(() => parseTrackerForm(raw, today), [raw, today])
  const preview = useMemo(() => {
    if (!parsed.ok) return null
    const value = parsed.value
    return calculateTrackerSummary({
      plan: {
        startDate: value.startDate,
        planUnit: value.planUnit,
        planQuantity: value.planQuantity,
        skipsExtendPlan: value.skipsExtendPlan,
        pricePaidMinor: value.pricePaidMinor,
      },
      slots: value.slots,
      away: [],
      today,
    })
  }, [parsed, today])

  if (state.status === 'created') {
    return <TrackerCreated messName={state.messName} summary={state.summary} onTrackAnother={onTrackAnother} />
  }

  // Problems are shown only after a first failed save, and then follow what the student types.
  const errors = state.status === 'error' && !parsed.ok ? parsed.errors : {}
  const range = trackerStartDateRange(today)
  const unit = PLAN_UNIT_LABELS[planUnit]
  const limits = TRACKER_LIMITS.quantity[planUnit]

  return (
    <form action={formAction} noValidate className="space-y-8">
      {state.status === 'error' ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {state.message}
        </p>
      ) : null}

      <section className="space-y-3" aria-labelledby="mess-heading">
        <h2 id="mess-heading" className="text-base font-bold text-ink-950">Which mess or tiffin service?</h2>
        {linked ? (
          <>
            <input type="hidden" name="mess_id" value={messId} />
            <div className="flex items-center gap-3 rounded-2xl border border-warmborder bg-white px-4 py-3">
              <Store className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
              <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink-950">{messName}</p>
              <Link
                href="/student-dashboard/my-tiffin/new"
                className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-brand-700 no-underline hover:text-brand-800"
              >
                Not this one?
              </Link>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <label htmlFor="mess-name" className="block text-sm text-ink-700">
              Type the name of your own mess or tiffin service. It stays private to you.
            </label>
            <Input
              id="mess-name"
              name="mess_name"
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              maxLength={TRACKER_LIMITS.nameMax}
              autoComplete="off"
              placeholder="For example, Maa Annapurna Tiffin"
              aria-invalid={errors.messName ? true : undefined}
              aria-describedby={errors.messName ? 'mess-name-error' : undefined}
            />
            {errors.messName ? (
              <p id="mess-name-error" role="alert" className="text-sm font-medium text-rose-700">{errors.messName}</p>
            ) : null}
          </div>
        )}
        {linked && errors.messName ? (
          <p role="alert" className="text-sm font-medium text-rose-700">{errors.messName}</p>
        ) : null}
      </section>

      <FieldGroup legend="How do you get your meals?" error={errors.serviceType} errorId="service-error">
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(SERVICE_TYPE_LABELS) as TrackerServiceType[]).map((value) => (
            <RadioCard
              key={value}
              name="service_type"
              value={value}
              checked={serviceType === value}
              onChange={() => setServiceType(value)}
              title={SERVICE_TYPE_LABELS[value]}
            />
          ))}
        </div>
      </FieldGroup>

      <FieldGroup legend="Which meals do you take?" hint="Choose every meal that is part of your plan." error={errors.meals} errorId="meals-error">
        <div className="flex flex-wrap gap-2">
          {MEAL_CHOICES.map((meal) => (
            <CheckChip
              key={meal.value}
              name="meals"
              value={meal.value}
              checked={meals.indexOf(meal.value) !== -1}
              onChange={(on) => setMeals((current) => toggle(current, meal.value, on))}
            >
              {meal.label}
            </CheckChip>
          ))}
        </div>
      </FieldGroup>

      <FieldGroup
        legend="On which days?"
        hint="Days you leave out are your weekly off, so they never count as skipped."
        error={errors.days}
        errorId="days-error"
      >
        <div className="flex flex-wrap gap-2">
          {DAY_CHOICES.map((day) => (
            <CheckChip
              key={day.value}
              name="days"
              value={String(day.value)}
              label={day.long}
              checked={days.indexOf(day.value) !== -1}
              onChange={(on) => setDays((current) => toggle(current, day.value, on))}
            >
              {day.short}
            </CheckChip>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4">
          {DAY_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setDays(preset.days)}
              className="min-h-11 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </FieldGroup>

      <section className="space-y-2" aria-labelledby="start-heading">
        <label id="start-heading" htmlFor="start-date" className="block text-base font-bold text-ink-950">
          When does your plan start?
        </label>
        <p className="text-sm leading-6 text-ink-500">Pick the first day of the plan, even if it started a few weeks ago.</p>
        <Input
          id="start-date"
          name="start_date"
          type="date"
          value={startDate}
          min={range.min}
          max={range.max}
          onChange={(event) => setStartDate(event.target.value)}
          className="max-w-xs"
          aria-invalid={errors.startDate ? true : undefined}
          aria-describedby={errors.startDate ? 'start-error' : undefined}
        />
        {errors.startDate ? <p id="start-error" role="alert" className="text-sm font-medium text-rose-700">{errors.startDate}</p> : null}
      </section>

      <FieldGroup legend="How is your plan counted?" error={errors.planUnit} errorId="unit-error">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(PLAN_UNIT_LABELS) as TrackerPlanUnit[]).map((value) => (
            <RadioCard
              key={value}
              name="plan_unit"
              value={value}
              checked={planUnit === value}
              onChange={() => {
                setPlanUnit(value)
                setPlanQuantity(DEFAULT_QUANTITY[value])
              }}
              title={PLAN_UNIT_LABELS[value].choice}
            />
          ))}
        </div>
        <div className="space-y-2">
          <label htmlFor="plan-quantity" className="block text-sm font-semibold text-ink-700">
            How many {unit.many} did you buy?
          </label>
          <div className="flex items-center gap-3">
            <Input
              id="plan-quantity"
              name="plan_quantity"
              inputMode="numeric"
              autoComplete="off"
              value={planQuantity}
              onChange={(event) => setPlanQuantity(event.target.value.replace(/[^\d]/g, ''))}
              className="max-w-[8rem]"
              aria-invalid={errors.planQuantity ? true : undefined}
              aria-describedby={errors.planQuantity ? 'quantity-error' : 'quantity-hint'}
            />
            <span className="text-sm text-ink-700">{unit.many}</span>
          </div>
          <p id="quantity-hint" className="text-xs text-ink-500">From {limits.min} to {limits.max}.</p>
          {errors.planQuantity ? <p id="quantity-error" role="alert" className="text-sm font-medium text-rose-700">{errors.planQuantity}</p> : null}
        </div>
      </FieldGroup>

      <FieldGroup
        legend="If you skip a meal, what happens to it?"
        hint="This decides whether skipping moves your end date."
        error={errors.skipsExtendPlan}
        errorId="skips-error"
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <RadioCard
            name="skips_extend_plan"
            value="yes"
            checked={skipsExtend === 'yes'}
            onChange={() => setSkipsExtend('yes')}
            title="It is given back"
            description="My plan runs longer by the meals I skip."
          />
          <RadioCard
            name="skips_extend_plan"
            value="no"
            checked={skipsExtend === 'no'}
            onChange={() => setSkipsExtend('no')}
            title="It is lost"
            description="The plan ends on the same day either way."
          />
        </div>
      </FieldGroup>

      <section className="space-y-2" aria-labelledby="price-heading">
        <label id="price-heading" htmlFor="price" className="block text-base font-bold text-ink-950">
          What did you pay? <span className="font-normal text-ink-500">(optional)</span>
        </label>
        <p className="text-sm leading-6 text-ink-500">Only to show what each meal costs you. Leave it empty if you prefer.</p>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="text-sm font-semibold text-ink-700">₹</span>
          <Input
            id="price"
            name="price"
            inputMode="decimal"
            autoComplete="off"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="max-w-[10rem]"
            aria-label="Amount paid in rupees"
            aria-invalid={errors.price ? true : undefined}
            aria-describedby={errors.price ? 'price-error' : undefined}
          />
        </div>
        {errors.price ? <p id="price-error" role="alert" className="text-sm font-medium text-rose-700">{errors.price}</p> : null}
      </section>

      <section aria-live="polite" className="rounded-2xl border border-warmborder bg-white p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-ink-950">
          <CalendarDays className="h-4 w-4 text-brand-600" aria-hidden="true" /> What this works out to
        </p>
        {preview && preview.projectionAvailable && preview.endDate ? (
          <p className="mt-2 text-sm leading-6 text-ink-700">
            Your plan would end on <span className="font-bold text-ink-950">{formatDate(preview.endDate)}</span>
            {preview.mealsBought !== null ? <>, with <span className="font-bold text-ink-950">{preview.mealsBought}</span> meals in total</> : null}.
          </p>
        ) : (
          <p className="mt-2 text-sm leading-6 text-ink-500">
            {parsed.ok ? 'We could not work out an end date from these answers.' : 'Answer the questions above and the end date shows here.'}
          </p>
        )}
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-ink-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Tracked by you, not verified by the mess. Only you can see it.
        </p>
      </section>

      <SubmitButton pendingText="Saving…" className="w-full sm:w-auto">
        Start tracking
      </SubmitButton>
    </form>
  )
}

/** Starts a fresh form (all answers cleared) when the student taps "Track another". */
export function TrackerForm({ messId, messName, today }: { messId: string | null; messName: string | null; today: string }) {
  const [formKey, setFormKey] = useState(0)
  // After saving one tracker, the next one starts as a custom mess (the student picks or types the name).
  const [startOver, setStartOver] = useState(false)
  return (
    <TrackerFormInner
      key={formKey}
      messId={startOver ? null : messId}
      messName={startOver ? null : messName}
      today={today}
      onTrackAnother={() => {
        setStartOver(true)
        setFormKey((current) => current + 1)
      }}
    />
  )
}
