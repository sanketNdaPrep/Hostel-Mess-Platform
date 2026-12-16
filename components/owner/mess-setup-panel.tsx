'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Circle, EyeOff, Plus, Rocket, Save } from 'lucide-react'
import {
  addMessPlan,
  saveMealSetting,
  saveMessDetails,
  setMessPlanActive,
  type SetupActionResult,
} from '@/app/owner-dashboard/setup-actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  LISTING_GAP_KEYS,
  LISTING_GAP_LABELS,
  LISTING_STATE_COPY,
  getListingState,
  type ListingGap,
} from '@/lib/owner/listing-status'

export type MessSetupPlan = {
  id: string
  name: string
  billingMode: string
  entitledMeals: number
  mealTypes: string[]
  priceMinor: number
  isActive: boolean
}

export type MessSetupMealSetting = {
  mealType: string
  cutoffTime: string
  serviceStart: string | null
  serviceEnd: string | null
  availableDays: number[]
  isAvailable: boolean
}

export type MessSetupData = {
  messId: string
  messName: string
  status: string | null
  gaps: ListingGap[] | null
  addressLine: string
  city: string
  state: string
  postalCode: string
  foodType: string
  description: string
  plans: MessSetupPlan[]
  mealSettings: MessSetupMealSetting[]
}

const MEALS = [
  { value: 'breakfast', label: 'Breakfast', start: '07:30', end: '09:30', cutoff: '06:00' },
  { value: 'lunch', label: 'Lunch', start: '12:30', end: '14:30', cutoff: '10:00' },
  { value: 'dinner', label: 'Dinner', start: '19:30', end: '21:30', cutoff: '17:00' },
] as const

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
]

const selectClass =
  'flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'

function hhmm(value: string | null, fallback: string): string {
  return value ? value.slice(0, 5) : fallback
}

function inr(priceMinor: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(priceMinor / 100)
}

function dayLabels(days: number[]): string {
  if (days.length === 7) return 'Every day'
  return DAYS.filter((d) => days.includes(d.value)).map((d) => d.label).join(', ')
}

function Feedback({ result }: { result: SetupActionResult | null }) {
  if (!result) return null
  return (
    <p
      role={result.success ? 'status' : 'alert'}
      className={result.success ? 'rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700' : 'rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700'}
    >
      {result.message}
    </p>
  )
}

function useSetupForm(action: (formData: FormData) => Promise<SetupActionResult>) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<SetupActionResult | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setSaving(true)
    setResult(null)
    try {
      const response = await action(new FormData(form))
      setResult(response)
      if (response.success) router.refresh()
    } catch {
      setResult({ success: false, message: 'Something went wrong. Please try again.' })
    } finally {
      setSaving(false)
    }
  }
  return { saving, result, submit }
}

function Section({ title, hint, open, children }: { title: string; hint: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block text-sm font-bold text-slate-900">{title}</span>
          <span className="block text-xs text-slate-500">{hint}</span>
        </span>
        <Plus className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-45" aria-hidden="true" />
      </summary>
      <div className="border-t border-slate-100 px-4 py-4">{children}</div>
    </details>
  )
}

function DetailsForm({ setup }: { setup: MessSetupData }) {
  const { saving, result, submit } = useSetupForm(saveMessDetails)
  const id = (name: string) => name + '-' + setup.messId
  return (
    <form className="space-y-4" onSubmit={submit}>
      <input type="hidden" name="mess_id" value={setup.messId} />
      <div>
        <label htmlFor={id('address_line')} className="mb-1.5 block text-sm font-semibold text-slate-700">Street address</label>
        <Input id={id('address_line')} name="address_line" required minLength={3} maxLength={200} defaultValue={setup.addressLine} autoComplete="street-address" placeholder="e.g. 12 College Road, near Gate 2" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={id('city')} className="mb-1.5 block text-sm font-semibold text-slate-700">City</label>
          <Input id={id('city')} name="city" required minLength={2} maxLength={80} defaultValue={setup.city} autoComplete="address-level2" />
        </div>
        <div>
          <label htmlFor={id('state')} className="mb-1.5 block text-sm font-semibold text-slate-700">State</label>
          <Input id={id('state')} name="state" required minLength={2} maxLength={80} defaultValue={setup.state} autoComplete="address-level1" />
        </div>
        <div>
          <label htmlFor={id('postal_code')} className="mb-1.5 block text-sm font-semibold text-slate-700">Postal code</label>
          <Input id={id('postal_code')} name="postal_code" inputMode="numeric" maxLength={10} defaultValue={setup.postalCode} autoComplete="postal-code" />
        </div>
      </div>
      <div>
        <label htmlFor={id('food_type')} className="mb-1.5 block text-sm font-semibold text-slate-700">Food type</label>
        <select id={id('food_type')} name="food_type" required defaultValue={setup.foodType || 'veg'} className={selectClass}>
          <option value="veg">Vegetarian</option>
          <option value="non_veg">Non-vegetarian</option>
          <option value="both">Both</option>
        </select>
      </div>
      <div>
        <label htmlFor={id('description')} className="mb-1.5 block text-sm font-semibold text-slate-700">About your mess <span className="font-normal text-slate-400">(optional)</span></label>
        <textarea id={id('description')} name="description" rows={3} maxLength={500} defaultValue={setup.description} className={selectClass + ' h-auto'} placeholder="Home-style food, hygienic kitchen, weekly menu…" />
      </div>
      <Feedback result={result} />
      <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={saving}><Save className="h-4 w-4" aria-hidden="true" />{saving ? 'Saving…' : 'Save details'}</Button>
    </form>
  )
}

function PlanRow({ plan }: { plan: MessSetupPlan }) {
  const { saving, result, submit } = useSetupForm(setMessPlanActive)
  return (
    <li className="rounded-lg border border-slate-200 px-3 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{plan.name}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {plan.entitledMeals} {plan.billingMode === 'DAY_WISE' ? 'days' : 'meals'} · {plan.mealTypes.join(', ')} · {inr(plan.priceMinor)}
          </p>
        </div>
        <Badge variant={plan.isActive ? 'success' : 'muted'}>{plan.isActive ? 'Visible' : 'Hidden'}</Badge>
      </div>
      <form className="mt-2" onSubmit={submit}>
        <input type="hidden" name="plan_id" value={plan.id} />
        <input type="hidden" name="is_active" value={plan.isActive ? 'false' : 'true'} />
        <Button type="submit" variant="outline" className="min-h-11" disabled={saving}>{plan.isActive ? 'Hide from students' : 'Show to students'}</Button>
      </form>
      <div className="mt-2"><Feedback result={result} /></div>
    </li>
  )
}

function PlanForm({ setup }: { setup: MessSetupData }) {
  const { saving, result, submit } = useSetupForm(addMessPlan)
  const id = (name: string) => name + '-plan-' + setup.messId
  return (
    <div className="space-y-5">
      {setup.plans.length > 0 ? <ul className="space-y-2">{setup.plans.map((plan) => <PlanRow key={plan.id} plan={plan} />)}</ul> : <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">No plans yet. Add your first plan below.</p>}
      <form className="space-y-4" onSubmit={submit} key={setup.plans.length}>
        <input type="hidden" name="mess_id" value={setup.messId} />
        <p className="text-sm font-semibold text-slate-800">Add a plan</p>
        <div>
          <label htmlFor={id('name')} className="mb-1.5 block text-sm font-semibold text-slate-700">Plan name</label>
          <Input id={id('name')} name="name" required minLength={2} maxLength={80} placeholder="e.g. Monthly lunch and dinner" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={id('billing_mode')} className="mb-1.5 block text-sm font-semibold text-slate-700">Counted in</label>
            <select id={id('billing_mode')} name="billing_mode" defaultValue="MEAL_COUNTER" className={selectClass}>
              <option value="MEAL_COUNTER">Meals</option>
              <option value="DAY_WISE">Days</option>
            </select>
          </div>
          <div>
            <label htmlFor={id('entitled_meals')} className="mb-1.5 block text-sm font-semibold text-slate-700">How many</label>
            <Input id={id('entitled_meals')} name="entitled_meals" type="number" inputMode="numeric" min={1} max={1000} step={1} required placeholder="e.g. 60" />
          </div>
          <div>
            <label htmlFor={id('price_inr')} className="mb-1.5 block text-sm font-semibold text-slate-700">Price (₹)</label>
            <Input id={id('price_inr')} name="price_inr" type="number" inputMode="decimal" min={0} max={100000} step="0.01" required placeholder="e.g. 3000" />
          </div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-slate-700">Meals included</legend>
          <div className="flex flex-wrap gap-2">
            {MEALS.map((meal) => (
              <label key={meal.value} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                <input type="checkbox" name="meal_types" value={meal.value} defaultChecked={meal.value !== 'breakfast'} className="h-4 w-4 accent-primary" />
                {meal.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Feedback result={result} />
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={saving}><Plus className="h-4 w-4" aria-hidden="true" />{saving ? 'Adding…' : 'Add plan'}</Button>
      </form>
    </div>
  )
}

function MealSettingForm({ setup, meal }: { setup: MessSetupData; meal: (typeof MEALS)[number] }) {
  const existing = setup.mealSettings.find((s) => s.mealType === meal.value)
  const { saving, result, submit } = useSetupForm(saveMealSetting)
  const id = (name: string) => name + '-' + meal.value + '-' + setup.messId
  const days = existing?.availableDays ?? [1, 2, 3, 4, 5, 6, 7]
  return (
    <form className="space-y-3 rounded-lg border border-slate-200 p-3" onSubmit={submit}>
      <input type="hidden" name="mess_id" value={setup.messId} />
      <input type="hidden" name="meal_type" value={meal.value} />
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-slate-900">{meal.label}</p>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="is_available" defaultChecked={existing ? existing.isAvailable : true} className="h-4 w-4 accent-primary" />
          I serve this meal
        </label>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label htmlFor={id('cutoff')} className="mb-1 block text-xs font-semibold text-slate-600">Pause cutoff</label>
          <Input id={id('cutoff')} name="cutoff_time" type="time" required defaultValue={hhmm(existing?.cutoffTime ?? null, meal.cutoff)} />
        </div>
        <div>
          <label htmlFor={id('start')} className="mb-1 block text-xs font-semibold text-slate-600">Starts</label>
          <Input id={id('start')} name="service_start_time" type="time" required defaultValue={hhmm(existing?.serviceStart ?? null, meal.start)} />
        </div>
        <div>
          <label htmlFor={id('end')} className="mb-1 block text-xs font-semibold text-slate-600">Ends</label>
          <Input id={id('end')} name="service_end_time" type="time" required defaultValue={hhmm(existing?.serviceEnd ?? null, meal.end)} />
        </div>
      </div>
      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-slate-600">Days served{existing ? ' (now: ' + dayLabels(existing.availableDays) + ')' : ''}</legend>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((day) => (
            <label key={day.value} className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary">
              <input type="checkbox" name="available_days" value={day.value} defaultChecked={days.includes(day.value)} className="sr-only" />
              {day.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Feedback result={result} />
      <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={saving}><Save className="h-4 w-4" aria-hidden="true" />{saving ? 'Saving…' : 'Save ' + meal.label.toLowerCase()}</Button>
    </form>
  )
}

export function MessSetupPanel({ setup }: { setup: MessSetupData }) {
  const state = getListingState(setup.status, setup.gaps)
  const copy = LISTING_STATE_COPY[state]
  const gaps = setup.gaps ?? []
  const needs = (...keys: ListingGap[]) => state === 'setup_needed' && keys.some((k) => gaps.includes(k))
  const Icon = state === 'hidden_low_ratings' ? EyeOff : Rocket

  return (
    <Card className="h-full border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold tracking-tight text-slate-950">{copy.title}</h3>
            <Badge variant={state === 'live' ? 'success' : state === 'setup_needed' ? 'outline' : 'danger'}>{copy.badge}</Badge>
          </div>
          <p className="mt-1 truncate text-xs text-slate-500">{setup.messName}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{copy.body}</p>
        </div>
      </div>

      {state === 'setup_needed' || state === 'live' ? (
        <ul className="mt-4 grid gap-1.5 sm:grid-cols-2" aria-label="Listing checklist">
          {LISTING_GAP_KEYS.map((key) => {
            const done = setup.gaps !== null && !gaps.includes(key)
            return (
              <li key={key} className="flex items-center gap-2 text-sm text-slate-700">
                {done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" /> : <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-label="To do" />}
                <span className={done ? 'text-slate-500' : 'font-medium text-slate-900'}>{LISTING_GAP_LABELS[key]}</span>
              </li>
            )
          })}
        </ul>
      ) : null}
      {state === 'setup_needed' ? <p className="mt-3 text-xs leading-5 text-slate-500">Map pin and payment QR are set in the “Mess location” and “Payment details” sections below.</p> : null}

      <div className="mt-5 space-y-3">
        <Section title="Address and details" hint="Where you are and what you serve" open={needs('address')}>
          <DetailsForm setup={setup} />
        </Section>
        <Section title="Plans and prices" hint={setup.plans.length + (setup.plans.length === 1 ? ' plan' : ' plans')} open={needs('plan')}>
          <PlanForm setup={setup} />
        </Section>
        <Section title="Meals, times and pause cutoff" hint="Students can pause a meal until its cutoff time (IST)" open={needs('meal_settings')}>
          <div className="space-y-3">
            {MEALS.map((meal) => <MealSettingForm key={meal.value} setup={setup} meal={meal} />)}
          </div>
        </Section>
      </div>
    </Card>
  )
}
