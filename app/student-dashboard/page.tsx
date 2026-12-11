import { signOutAction } from '@/app/auth/actions'
import { requireRole } from '@/utils/supabase/require-role'

export default async function StudentDashboardPage() {
  const user = await requireRole('student')
  return (
    <main className="dashboard-page">
      <section className="dashboard-card">
        <div className="brand"><span className="brand-mark" aria-hidden="true">HM</span><span>Hostel Mess Platform</span></div>
        <p className="auth-kicker" style={{ marginTop: 36 }}>Student workspace</p>
        <h1>Your meal space.</h1>
        <p>You are signed in. Your student dashboard is protected by your verified profile role.</p>
        <div className="dashboard-meta">Signed in as <strong>{user.email ?? 'Student account'}</strong></div>
        <div className="dashboard-actions">
          <form action={signOutAction}><button className="primary-button" type="submit">Sign out</button></form>
        </div>
      </section>
    </main>
  )
}