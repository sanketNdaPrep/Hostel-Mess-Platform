import Link from 'next/link'
import { getApprovedMessCount } from '@/lib/discovery/public-listings'

// Rendered per request; only the listing count inside is cached (see lib/discovery/public-listings.ts).
export const dynamic = 'force-dynamic'

export default async function Home() {
  const approved = await getApprovedMessCount()

  return (
    <main className="home-page">
      <section className="home-card">
        <Link href="/" className="brand" aria-label="Hostel Mess Platform home">
          <span className="brand-mark" aria-hidden="true">HM</span>
          <span>Hostel Mess Platform</span>
        </Link>
        <h1>Meals, made easier.</h1>
        <p>Discover nearby mess services, manage your meal plan, and keep a clear record of every meal.</p>
        <div className="home-actions">
          <Link className="primary-button" href="/login">Log in</Link>
          <Link className="secondary-button" href="/register">Create account</Link>
        </div>
        <p className="home-status">
          {approved.ok ? `${approved.count} approved mess listings currently available.` : 'Mess listings are temporarily unavailable.'}
        </p>
      </section>
    </main>
  )
}