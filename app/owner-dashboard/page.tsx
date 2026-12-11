import { signOutAction } from '@/app/auth/actions'
import { requireRole } from '@/utils/supabase/require-role'

export default async function OwnerDashboardPage() {
  const user = await requireRole('mess_owner')
  return (
    <main className="dashboard-page">
      <section className="dashboard-card">
        <div className="brand"><span className="brand-mark" aria-hidden="true">HM</span><span>Hostel Mess Platform</span></div>
        <p className="auth-kicker" style={{ marginTop: 36 }}>Mess owner workspace</p>
        <h1>Your mess workspace.</h1>
        <p>Your verified owner role is active. Owner tools will be added in the discovery and operations phases.</p>
        <div className="dashboard-meta">Signed in as <strong>{user.email ?? 'Mess owner account'}</strong></div>
        <div className="dashboard-actions">
          <form action={signOutAction}><button className="primary-button" type="submit">Sign out</button></form>
        </div>
      </section>
    </main>
  )
}