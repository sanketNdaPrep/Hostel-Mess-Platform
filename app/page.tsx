import Link from 'next/link'
import { createClient } from '@/utils/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data: messes, error } = await supabase
    .from('messes')
    .select('id')
    .eq('status', 'approved')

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
          {error ? 'Mess listings are temporarily unavailable.' : `${messes?.length ?? 0} approved mess listings currently available.`}
        </p>
      </section>
    </main>
  )
}