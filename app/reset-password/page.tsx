import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AuthShell } from '@/components/auth/auth-shell'
import { updatePasswordAction } from '@/app/auth/password-actions'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthSubmitButton } from '@/components/ui/submit-button'
import { RESET_COOKIE } from '@/lib/auth/reset-password'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { createClient } from '@/utils/supabase/server'

type SearchParams = { error?: string | string[] }
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
const errors: Record<string, string> = {
  weak_password: 'Use a password with at least 8 characters.',
  too_long: 'That password is too long. Use at most 72 characters.',
  mismatch: 'The two passwords are not the same. Type them again.',
  breached_password: 'That password has appeared in a known data breach. Please choose a different one.',
  same_password: 'Choose a password that is different from your old one.',
  failed: 'We could not change your password. Please try again, or request a new link.',
}

export const metadata: Metadata = { title: 'Choose a new password', ...PRIVATE_PAGE_METADATA }

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const error = first(params.error)

  // Needs the session made by the e-mailed link and the short-lived cookie the callback set.
  const cookieStore = await cookies()
  let hasSession = false
  try {
    const supabase = await createClient()
    const { data, error: claimsError } = await supabase.auth.getClaims()
    hasSession = !claimsError && typeof data?.claims.sub === 'string'
  } catch {
    hasSession = false
  }
  if (!hasSession || !cookieStore.get(RESET_COOKIE)) redirect('/forgot-password?error=link_expired')

  return (
    <AuthShell
      label="Almost done"
      title="Choose a new password"
      description="Pick a password you have not used elsewhere. After saving, you will log in again with it."
    >
      {error && errors[error] ? <p className="auth-alert" role="alert">{errors[error]}</p> : null}
      <form action={updatePasswordAction} className="form-stack">
        <div className="form-field">
          <label htmlFor="password">New password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} required />
        </div>
        <div className="form-field">
          <label htmlFor="confirm_password">Confirm new password</label>
          <PasswordInput id="confirm_password" name="confirm_password" autoComplete="new-password" placeholder="Type it again" minLength={8} required />
        </div>
        <AuthSubmitButton pendingText="Saving your password…">Save new password</AuthSubmitButton>
      </form>
      <p className="auth-extra">Saving signs you out on every device, including this one, so only the new password works afterwards.</p>
    </AuthShell>
  )
}
