import Link from 'next/link'
import { AuthShell } from '@/components/auth/auth-shell'
import { signOutAction } from '@/app/auth/actions'

export default function OwnerPendingPage() {
  return (
    <AuthShell
      label="Owner onboarding"
      title="Your account is created."
      description="Owner access is not enabled yet. A trusted platform administrator must verify your details and promote your profile before the owner dashboard can be opened."
      footer={<>Already approved? <Link href="/login">Log in again</Link></>}
    >
      <div className="auth-notice" role="status">
        Your account currently has student-level permissions. Choosing “Mess owner” during registration does not grant owner privileges.
      </div>
      <div className="form-stack">
        <Link className="secondary-button" href="/student-dashboard">Continue with student access</Link>
        <form action={signOutAction}><button className="primary-button" type="submit">Sign out</button></form>
      </div>
    </AuthShell>
  )
}