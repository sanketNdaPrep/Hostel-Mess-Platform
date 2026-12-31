import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { signInAction } from '@/app/auth/actions'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthSubmitButton } from '@/components/ui/submit-button'
import { redirectSignedInUser } from '@/utils/supabase/redirect-signed-in'

type SearchParams = { error?: string | string[]; notice?: string | string[] }
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
const errors: Record<string, string> = {
  invalid_credentials: 'The email or password is incorrect. Please try again.',
  missing_fields: 'Enter both your email address and password.',
  session_required: 'Your session has expired. Please log in again.',
  configuration: 'Authentication is not configured yet. Please contact the platform administrator.',
  verification_failed: 'The confirmation link is invalid or has expired. Please request a new one.',
}

export const metadata: Metadata = {
  title: 'Log in',
  description: 'Log in to find a mess, pause meals and check your meal record.',
  alternates: { canonical: '/login' },
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const resolvedSearchParams = await searchParams
  const error = first(resolvedSearchParams.error)
  const notice = first(resolvedSearchParams.notice)
  // Signed-in people never see the form. Skipped when an error is shown, so a session the dashboard
  // just rejected (for example a revoked admin session) can never bounce back and forth.
  if (!error) await redirectSignedInUser()
  return (
    <AuthShell
      label="Welcome back"
      title="Log in to your account"
      description="Use the email address and password linked to your account."
      footer={<>New to the platform? <Link href="/register">Create an account</Link></>}
    >
      {error && errors[error] ? <p className="auth-alert" role="alert">{errors[error]}</p> : null}
      {notice === 'check_email' ? (
        <p className="auth-notice" role="status">Check your inbox and confirm your email address. The secure link will return you to the platform.</p>
      ) : null}
      {notice === 'password_changed' ? (
        <p className="auth-notice" role="status">Your password was changed. Log in with the new password.</p>
      ) : null}
      {notice === 'signed_out' ? <p className="auth-notice" role="status">You have been securely signed out.</p> : null}
      <form action={signInAction} className="form-stack">
        <div className="form-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </div>
        <div className="form-field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Enter your password" required />
          <Link href="/forgot-password" className="forgot-link">Forgot password?</Link>
        </div>
        <AuthSubmitButton pendingText="Logging in…">Log in</AuthSubmitButton>
      </form>
      <p className="auth-extra">Your dashboard is selected automatically from the trusted role stored on your profile.</p>
    </AuthShell>
  )
}