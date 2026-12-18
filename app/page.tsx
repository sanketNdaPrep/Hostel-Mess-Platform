import type { Metadata } from 'next'
import Link from 'next/link'
import { getApprovedMessCount } from '@/lib/discovery/public-listings'
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from '@/lib/site'

// Rendered per request; only the listing count inside is cached (see lib/discovery/public-listings.ts).
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_IN',
    title: SITE_NAME + ': meals, made easier',
    description: SITE_DESCRIPTION,
    url: '/',
  },
}

export default async function Home() {
  const approved = await getApprovedMessCount()
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: getSiteUrl(),
    description: SITE_DESCRIPTION,
    inLanguage: 'en-IN',
  }

  return (
    <main className="home-page">
      <script
        type="application/ld+json"
        // Static, server-built object; "<" is escaped so the JSON can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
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