import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

const chipFace =
  'flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-warmborder bg-white px-3.5 text-sm font-semibold text-ink-700 transition-colors ' +
  'peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-800 ' +
  'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ' +
  'peer-disabled:opacity-50'

/** A pill that behaves like a checkbox (real input, so it submits with the form and works with a keyboard). */
export function CheckChip({
  name,
  value,
  checked,
  onChange,
  children,
  label,
}: {
  name: string
  value: string
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
  /** Spoken name when the visible text is short (for example "Mon"). */
  label?: string
}) {
  return (
    <label className="relative cursor-pointer">
      <input
        type="checkbox"
        name={name}
        value={value}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        className="peer sr-only"
      />
      <span className={chipFace}>{children}</span>
    </label>
  )
}

/** A larger radio card with a title and one line of explanation. */
export function RadioCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  className,
}: {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  title: string
  description?: string
  className?: string
}) {
  return (
    <label className={cn('relative block cursor-pointer', className)}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={
          'flex min-h-11 flex-col justify-center gap-0.5 rounded-2xl border border-warmborder bg-white px-4 py-3 transition-colors ' +
          'peer-checked:border-brand-600 peer-checked:bg-brand-50 ' +
          'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2'
        }
      >
        <span className="text-sm font-bold text-ink-950">{title}</span>
        {description ? <span className="text-xs leading-5 text-ink-500">{description}</span> : null}
      </span>
    </label>
  )
}

export function FieldGroup({
  legend,
  hint,
  error,
  errorId,
  children,
}: {
  legend: string
  hint?: string
  error?: string
  errorId: string
  children: ReactNode
}) {
  return (
    <fieldset className="space-y-3" aria-describedby={error ? errorId : undefined}>
      <legend className="text-base font-bold text-ink-950">{legend}</legend>
      {hint ? <p className="-mt-1 text-sm leading-6 text-ink-500">{hint}</p> : null}
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
