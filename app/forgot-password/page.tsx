import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { requestPasswordResetAction } from '@/app/auth/password-actions'
import { AuthSubmitButton } from '@/components/ui/submit-button'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'

type SearchParams = { error?: string | string[]; notice?: string | string[] }
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
const errors: Record<string, string> = {
  invalid_email: 'Enter a valid email address.',
  rate_limited: 'A reset email was sent a moment ago. Wait a minute, then try again.',
  send_failed: 'We could not send the email right now. Please try again in a few minutes.',
  link_expired: 'That reset link is invalid, already used or has expired. Request a new one below.',
  configuration: 'Password reset is not configured yet. Please contact the platform administrator.',
}

export const metadata: Metadata = { title: 'Forgot password', ...PRIVATE_PAGE_METADATA }

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const error = first(params.error)
  const notice = first(params.notice)
  return (
    <AuthShell
      label="Account help"
      title="Forgot your password?"
      description="Enter the email address of your account and we will send you a link to choose a new password."
      footer={<>Remembered it? <Link href="/login">Back to log in</Link></>}
    >
      {error && errors[error] ? <p className="auth-alert" role="alert">{errors[error]}</p> : null}
      {notice === 'sent' ? (
        <p className="auth-notice" role="status">
          If an account exists for that email, a reset link is on its way. Open it in this same browser. It works once and expires soon. Check your spam folder too.
        </p>
      ) : null}
      <form action={requestPasswordResetAction} className="form-stack">
        <div className="form-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </div>
        <AuthSubmitButton pendingText="Sending the link…">Send reset link</AuthSubmitButton>
      </form>
      <p className="auth-extra">For your safety we show the same message whether or not the email has an account.</p>
    </AuthShell>
  )
}
