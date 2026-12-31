'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/utils/cn'

type PasswordInputProps = {
  id: string
  name: string
  autoComplete: 'current-password' | 'new-password'
  placeholder?: string
  minLength?: number
  required?: boolean
  /** Classes for the `<input>` itself. Leave empty inside `.form-field`, which styles it. */
  inputClassName?: string
  /** Optional icon drawn on the left inside the field (the home card uses a lock). */
  leadingIcon?: React.ReactNode
  /** Called with the current text on every keystroke (for strength hints). */
  onValueChange?: (value: string) => void
}

/**
 * Password field with a Show / Hide button (44px tap target, labelled for screen readers).
 * The password is hidden again whenever the form is sent, so it never stays visible on the next screen.
 * Used by every sign-in, sign-up, reset and change-password form.
 */
export function PasswordInput({ id, name, autoComplete, placeholder, minLength, required, inputClassName, leadingIcon, onValueChange }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonId = useId()

  useEffect(() => {
    const form = inputRef.current?.form
    if (!form) return
    const hide = () => setVisible(false)
    form.addEventListener('submit', hide)
    return () => form.removeEventListener('submit', hide)
  }, [])

  const Icon = visible ? EyeOff : Eye
  return (
    <div className="password-field relative">
      {leadingIcon}
      <input
        ref={inputRef}
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        placeholder={placeholder}
        minLength={minLength}
        required={required}
        onChange={onValueChange ? (event) => onValueChange(event.target.value) : undefined}
        // Stop the browser from correcting or capitalising a visible password.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn(inputClassName, 'pr-12')}
      />
      <button
        id={buttonId}
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label="Show password"
        aria-pressed={visible}
        aria-controls={id}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-ink-700 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </div>
  )
}
