import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { signUpAction } from '@/app/auth/actions'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthSubmitButton } from '@/components/ui/submit-button'
import { redirectSignedInUser } from '@/utils/supabase/redirect-signed-in'

type SearchParams = { error?: string | string[] }
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}
const errors: Record<string, string> = {
  invalid_fields: 'Complete all fields with a valid name and email address.',
  weak_password: 'Use a password with at least 8 characters.',
  breached_password: 'That password has appeared in a known data breach. Please choose a different one.',
  signup_failed: 'We could not create the account. Check the details and try again.',
  configuration: 'Authentication is not configured yet. Please contact the platform administrator.',
}

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create a free account to discover hostel mess and tiffin services and manage your meals.',
  alternates: { canonical: '/register' },
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const resolvedSearchParams = await searchParams
  const error = first(resolvedSearchParams.error)
  if (!error) await redirectSignedInUser()
  return (
    <AuthShell
      label="Get started"
      title="Create your account"
      description="Choose how you plan to use the platform. You can browse and manage your account after email confirmation."
      footer={<>Already registered? <Link href="/login">Log in</Link></>}
    >
      {error && errors[error] ? <p className="auth-alert" role="alert">{errors[error]}</p> : null}
      <form action={signUpAction} className="form-stack">
        <div className="form-field">
          <label htmlFor="full_name">Full name</label>
          <input id="full_name" name="full_name" type="text" autoComplete="name" placeholder="Your full name" minLength={2} maxLength={100} required />
        </div>
        <div className="form-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
        </div>
        <div className="form-field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="At least 8 characters" minLength={8} required />
        </div>
        <div className="form-field">
          <label htmlFor="account_type">I am registering as</label>
          <select id="account_type" name="account_type" defaultValue="student" required>
            <option value="student">Student</option>
            <option value="mess_owner">Mess owner</option>
          </select>
          <p className="form-hint">Everyone starts as a student. If you run a mess, you finish a short form inside the app and your listing goes live once its checklist is complete.</p>
        </div>
        <AuthSubmitButton pendingText="Creating your account…">Create account</AuthSubmitButton>
      </form>
    </AuthShell>
  )
}