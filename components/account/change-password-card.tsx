'use client'

import { useRef, useState, useTransition } from 'react'
import { CheckCircle2, KeyRound, LoaderCircle } from 'lucide-react'
import { changePasswordAction } from '@/app/auth/password-actions'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { CHANGE_PASSWORD_MESSAGES, passwordStrength, type ChangePasswordError } from '@/lib/auth/change-password'
import { cn } from '@/utils/cn'

const FIELD =
  'h-12 w-full rounded-2xl border-[1.5px] border-warmborder bg-canvas px-4 text-base text-ink-950 placeholder:text-ink-500 focus-visible:border-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200'

type Status = { kind: 'idle' } | { kind: 'error'; error: ChangePasswordError } | { kind: 'success'; signedOutOthers: boolean }

const BAR_COLORS = ['bg-rose-500', 'bg-rose-500', 'bg-turmeric-700', 'bg-leaf-700'] as const

/**
 * "Security" card for the student and owner profile pages: current password, new password twice, a
 * strength hint and an optional "sign out everywhere else". The server action does the real checks.
 */
export function ChangePasswordCard() {
  const formRef = useRef<HTMLFormElement>(null)
  const [newPassword, setNewPassword] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [pending, startTransition] = useTransition()
  const strength = passwordStrength(newPassword)

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setStatus({ kind: 'idle' })
    startTransition(async () => {
      try {
        const result = await changePasswordAction(formData)
        if (result.ok) {
          form.reset()
          setNewPassword('')
          setStatus({ kind: 'success', signedOutOthers: result.signedOutOthers })
        } else {
          setStatus({ kind: 'error', error: result.error })
        }
      } catch {
        setStatus({ kind: 'error', error: 'failed' })
      }
    })
  }

  return (
    <section aria-labelledby="security-heading" id="security" className="grid scroll-mt-4 gap-3">
      <div>
        <h2 id="security-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950">Security</h2>
        <p className="mt-1 text-sm text-ink-500">Change the password you use to log in.</p>
      </div>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className="grid gap-4 rounded-3xl border border-warmborder bg-white p-4 shadow-sm sm:p-6"
      >
        {status.kind === 'error' ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {CHANGE_PASSWORD_MESSAGES[status.error]}
          </p>
        ) : null}
        {status.kind === 'success' ? (
          <p role="status" className="flex items-start gap-2 rounded-xl border border-leaf-200 bg-leaf-50 px-3 py-2 text-sm text-leaf-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Your password was changed.
              {status.signedOutOthers ? ' Every other device was signed out.' : ''}
            </span>
          </p>
        ) : null}

        <div className="grid gap-1.5">
          <label htmlFor="current_password" className="text-sm font-semibold text-ink-700">Current password</label>
          <PasswordInput id="current_password" name="current_password" autoComplete="current-password" required inputClassName={FIELD} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="new_password" className="text-sm font-semibold text-ink-700">New password</label>
          <PasswordInput
            id="new_password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            inputClassName={FIELD}
            onValueChange={setNewPassword}
          />
          <div className="mt-1 flex items-center gap-2" aria-live="polite">
            <div className="flex w-20 shrink-0 gap-1" aria-hidden="true">
              {[1, 2, 3].map((segment) => (
                <span
                  key={segment}
                  className={cn('h-1.5 flex-1 rounded-full', strength.level >= segment ? BAR_COLORS[strength.level] : 'bg-warmborder')}
                />
              ))}
            </div>
            <p className="min-h-5 text-xs text-ink-700">{strength.label}</p>
          </div>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="confirm_new_password" className="text-sm font-semibold text-ink-700">Confirm new password</label>
          <PasswordInput id="confirm_new_password" name="confirm_password" autoComplete="new-password" placeholder="Type it again" minLength={8} required inputClassName={FIELD} />
        </div>

        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-ink-700">
          <input type="checkbox" name="sign_out_others" defaultChecked className="mt-0.5 h-5 w-5 shrink-0 accent-[#C2410C]" />
          <span>Sign me out on my other devices. Recommended if you think someone else knows your old password.</span>
        </label>

        <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:justify-self-start">
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
          {pending ? 'Changing…' : 'Change password'}
          <span className="sr-only" role="status" aria-live="polite">{pending ? 'Changing your password' : ''}</span>
        </Button>
      </form>
    </section>
  )
}
