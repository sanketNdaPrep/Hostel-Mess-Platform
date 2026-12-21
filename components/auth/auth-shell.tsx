import Link from 'next/link'
import { Utensils } from 'lucide-react'
import type { ReactNode } from 'react'

type AuthShellProps = {
  label: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthShell({ label, title, description, children, footer }: AuthShellProps) {
  return (
    <main className="auth-page">
      <aside className="auth-aside" aria-label="HostelMess">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><Utensils size={20} /></span>
          <span>HostelMess</span>
        </Link>
        <div className="aside-copy">
          <p className="aside-kicker">Better meals. Clear records.</p>
          <h2>Good food starts with a better system.</h2>
          <p>Find trusted mess services, keep meal plans organised, and make every meal easier to track.</p>
        </div>
        <p className="aside-foot">A simpler way to manage hostel meals.</p>
      </aside>
      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-head">
            <span className="auth-monogram" aria-hidden="true"><Utensils size={24} /></span>
            <p className="auth-kicker">{label}</p>
            <h1>{title}</h1>
            <p className="auth-description">{description}</p>
          </div>
          {children}
          {footer ? <div className="auth-footer">{footer}</div> : null}
        </div>
      </section>
    </main>
  )
}