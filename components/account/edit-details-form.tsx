'use client'

import { useId, useRef, useState, useTransition } from 'react'
import { CheckCircle2, LoaderCircle, Save } from 'lucide-react'
import { saveProfileDetailsAction, type SaveDetailsResult } from '@/app/profile-actions'
import { Button } from '@/components/ui/button'
import {
  DETAIL_LIMITS,
  FOOD_PREFERENCES,
  FOOD_PREFERENCE_LABELS,
  FULL_NAME_LIMITS,
  type ProfileDetails,
} from '@/lib/profile/details'
import { cn } from '@/utils/cn'

const FIELD =
  'h-12 w-full rounded-2xl border-[1.5px] border-warmborder bg-canvas px-4 text-base text-ink-950 placeholder:text-ink-500 focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 aria-[invalid=true]:border-rose-500'

type FieldName = 'full_name' | 'phone' | 'hostel_name' | 'city' | 'area' | 'food_preference' | 'bio'
type Status = { kind: 'idle' } | { kind: 'saved' } | { kind: 'error'; message: string; field?: FieldName }

export type EditDetailsFormProps = {
  fullName: string
  details: ProfileDetails
  /** Wording that fits the role: students live in a hostel, owners describe where they work. */
  labels: { place: string; placeHint: string; bio: string; bioPlaceholder: string }
  /** Food preference is for students (it helps discovery); owners do not see the box. */
  showFoodPreference: boolean
  /** Read-only account e-mail, shown so people know which login this is. */
  email: string | null
  /** The save action; defaults to the real Server Action (a different one is only passed by tests and previews). */
  action?: (formData: FormData) => Promise<SaveDetailsResult>
}

/**
 * "Your details" form shared by the student and owner profile pages: name, phone, place, city, area,
 * optional food preference and a short bio. The Server Action re-checks every rule; the database checks again.
 * Details are private: only the person themselves can read them.
 */
export function EditDetailsForm({ fullName, details, labels, showFoodPreference, email, action = saveProfileDetailsAction }: EditDetailsFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [bioLength, setBioLength] = useState(() => Array.from(details.bio ?? '').length)
  const [pending, startTransition] = useTransition()
  const baseId = useId()
  const id = (name: FieldName) => baseId + '-' + name
  const errorFor = (name: FieldName): string | null => (status.kind === 'error' && status.field === name ? status.message : null)

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setStatus({ kind: 'idle' })
    startTransition(async () => {
      try {
        const result = await action(formData)
        if (result.ok) {
          setStatus({ kind: 'saved' })
          return
        }
        setStatus({ kind: 'error', message: result.message, field: result.field })
        if (result.field) formRef.current?.querySelector<HTMLElement>('[name="' + result.field + '"]')?.focus()
      } catch {
        setStatus({ kind: 'error', message: 'We could not save your details. Please try again.' })
      }
    })
  }

  function textField(props: {
    name: FieldName
    label: string
    defaultValue: string
    hint?: string
    type?: string
    autoComplete?: string
    inputMode?: 'tel' | 'text'
    placeholder?: string
    required?: boolean
    maxLength?: number
  }) {
    const error = errorFor(props.name)
    const hintId = id(props.name) + '-hint'
    const errorId = id(props.name) + '-error'
    return (
      <div className="grid gap-1.5">
        <label htmlFor={id(props.name)} className="text-sm font-semibold text-ink-700">{props.label}</label>
        <input
          id={id(props.name)}
          name={props.name}
          type={props.type ?? 'text'}
          defaultValue={props.defaultValue}
          autoComplete={props.autoComplete}
          inputMode={props.inputMode}
          placeholder={props.placeholder}
          required={props.required}
          maxLength={props.maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={[props.hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
          className={FIELD}
        />
        {props.hint ? <p id={hintId} className="text-xs text-ink-500">{props.hint}</p> : null}
        {error ? <p id={errorId} className="text-sm font-semibold text-rose-700">{error}</p> : null}
      </div>
    )
  }

  const bioError = errorFor('bio')
  const foodError = errorFor('food_preference')
  const generalError = status.kind === 'error' && !status.field ? status.message : null

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-4 rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-6">
      {generalError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{generalError}</p>
      ) : null}
      {status.kind === 'saved' ? (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2 text-sm text-leaf-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your details were saved.</span>
        </p>
      ) : null}

      {textField({
        name: 'full_name',
        label: 'Full name',
        defaultValue: fullName,
        autoComplete: 'name',
        required: true,
        maxLength: FULL_NAME_LIMITS.max,
        hint: email ? 'Your login email is ' + email + ' and cannot be changed here.' : undefined,
      })}
      {textField({
        name: 'phone',
        label: 'Phone number',
        defaultValue: details.phone ?? '',
        type: 'tel',
        inputMode: 'tel',
        autoComplete: 'tel',
        placeholder: '98765 43210',
        hint: 'Optional. Only you can see it here. Mess owners never see a student phone number.',
      })}
      {textField({
        name: 'hostel_name',
        label: labels.place,
        defaultValue: details.hostelName ?? '',
        autoComplete: 'organization',
        maxLength: DETAIL_LIMITS.hostelName.max,
        hint: labels.placeHint,
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        {textField({ name: 'city', label: 'City', defaultValue: details.city ?? '', autoComplete: 'address-level2', maxLength: DETAIL_LIMITS.city.max, placeholder: 'Ranchi' })}
        {textField({ name: 'area', label: 'Area', defaultValue: details.area ?? '', autoComplete: 'address-level3', maxLength: DETAIL_LIMITS.area.max, placeholder: 'Morabadi' })}
      </div>

      {showFoodPreference ? (
        <div className="grid gap-1.5">
          <label htmlFor={id('food_preference')} className="text-sm font-semibold text-ink-700">Food preference</label>
          <select
            id={id('food_preference')}
            name="food_preference"
            defaultValue={details.foodPreference ?? ''}
            aria-invalid={foodError ? true : undefined}
            aria-describedby={foodError ? id('food_preference') + '-error' : undefined}
            className={cn(FIELD, 'appearance-auto')}
          >
            <option value="">Not set</option>
            {FOOD_PREFERENCES.map((value) => (
              <option key={value} value={value}>{FOOD_PREFERENCE_LABELS[value]}</option>
            ))}
          </select>
          {foodError ? <p id={id('food_preference') + '-error'} className="text-sm font-semibold text-rose-700">{foodError}</p> : null}
        </div>
      ) : null}

      <div className="grid gap-1.5">
        <label htmlFor={id('bio')} className="text-sm font-semibold text-ink-700">{labels.bio}</label>
        <textarea
          id={id('bio')}
          name="bio"
          rows={4}
          defaultValue={details.bio ?? ''}
          maxLength={DETAIL_LIMITS.bio.max * 2}
          placeholder={labels.bioPlaceholder}
          onChange={(event) => setBioLength(Array.from(event.target.value).length)}
          aria-invalid={bioError ? true : undefined}
          aria-describedby={id('bio') + '-count' + (bioError ? ' ' + id('bio') + '-error' : '')}
          className={cn(FIELD, 'h-auto min-h-28 resize-y py-3 leading-6')}
        />
        <p id={id('bio') + '-count'} className={cn('text-xs', bioLength > DETAIL_LIMITS.bio.max ? 'font-semibold text-rose-700' : 'text-ink-500')}>
          {bioLength} of {DETAIL_LIMITS.bio.max} characters
        </p>
        {bioError ? <p id={id('bio') + '-error'} className="text-sm font-semibold text-rose-700">{bioError}</p> : null}
      </div>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:justify-self-start">
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
        {pending ? 'Saving…' : 'Save details'}
        <span className="sr-only" role="status" aria-live="polite">{pending ? 'Saving your details' : ''}</span>
      </Button>
    </form>
  )
}
