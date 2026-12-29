import { staggerClass } from '@/lib/motion'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { HomeLoginCard } from '@/components/home/home-login-card'
import { LedgerPreview } from '@/components/home/ledger-preview'
import { getApprovedMessCount } from '@/lib/discovery/public-listings'
import { redirectSignedInUser } from '@/utils/supabase/redirect-signed-in'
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
  // Signed-in visitors go straight to their own dashboard; only signed-out visitors see this page.
  await redirectSignedInUser()
  const approved = await getApprovedMessCount()
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: getSiteUrl(),
    description: SITE_DESCRIPTION,
    inLanguage: 'en-IN',
  }

  const showCount = approved.ok && approved.count > 0

  return (
    <main className="bg-canvas text-ink-950">
      <script
        type="application/ld+json"
        // Static, server-built object; "<" is escaped so the JSON can never close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />

      <section
        className="border-b border-warmborder"
        style={{ backgroundImage: 'radial-gradient(#E7E0D6 1px, transparent 1px)', backgroundSize: '22px 22px' }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-10 px-4 pb-14 pt-6 sm:px-6 sm:pt-10 lg:gap-14 lg:pb-20 lg:pt-14">
          <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
            <span className="inline-flex items-center gap-2 self-start rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-semibold text-brand-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Dual-verified meal tracking
            </span>
            <h1 className="text-[2.4rem] font-extrabold leading-[1.07] tracking-[-0.03em] sm:text-5xl lg:text-[56px]">
              Every meal, counted by <span className="text-brand-600">both sides.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-700 sm:text-lg">
              Find a mess or tiffin near your hostel, pause a meal before the cutoff, and see your end date move on its own. No arguments about who ate what.
            </p>
            <ul className="flex flex-wrap gap-2.5">
              {['Pause before the cutoff', 'Owner marks served', 'Live end date'].map((chip) => (
                <li key={chip} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-warmborder bg-white px-4 text-sm font-semibold text-ink-700 shadow-sm">
                  <Check className="h-4 w-4 text-leaf-700" strokeWidth={2.6} aria-hidden="true" />
                  {chip}
                </li>
              ))}
            </ul>
            {showCount ? (
              <p className="text-sm text-ink-500">{approved.count} approved mess listings available right now.</p>
            ) : null}
          </div>
          {/* Phones and tablets: the log-in card comes first. On wide screens it sits beside the headline as before. */}
          <div className="order-first mx-auto w-full min-w-0 max-w-md flex-[0_1_440px] lg:order-none">
            <HomeLoginCard />
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 pb-6 pt-14 sm:px-6 lg:pt-[72px]">
        <div className="mb-8 max-w-2xl">
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-brand-600">The Meal Ledger</p>
          <h2 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Your week at a glance, and an end date you can trust.
          </h2>
        </div>
        <LedgerPreview />
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6 pt-12 sm:px-6">
        <ol className="grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className={'flex flex-col gap-3 rounded-3xl border border-warmborder bg-white p-6 shadow-sm transition-shadow duration-200 hover:shadow-card-hover motion-preset-fade motion-duration-300 ' + staggerClass(index)}>
              <span className={'grid h-10 w-10 place-items-center rounded-xl font-display text-lg font-extrabold ' + step.tone}>{index + 1}</span>
              <h3 className="text-xl font-bold tracking-tight">{step.title}</h3>
              <p className="text-[15px] leading-relaxed text-ink-700">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="owners" className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-7 rounded-[32px] bg-ink-900 p-7 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-12">
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-2.5">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-[34px]">Run a mess or tiffin service?</h2>
            <p className="max-w-xl text-base leading-relaxed text-stone-300">
              Add your address, plan and meal times. Once the checklist is complete your listing goes live on its own. Mark meals served in one tap and settle disputes with a record instead of a phone call.
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-brand-400 px-7 text-base font-extrabold text-ink-950 transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
          >
            Create an account
            <ArrowRight className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-warmborder px-4 py-7 text-center text-[13px] text-ink-500">
        HostelMess never handles your money. You pay the mess owner directly by UPI.
      </footer>
    </main>
  )
}

const STEPS = [
  {
    title: 'Pause before the cutoff',
    body: 'Skip a meal from your phone any time before the mess’s cutoff. Every action is timestamped so your schedule stays fair and transparent.',
    tone: 'bg-brand-50 text-brand-700',
  },
  {
    title: 'The owner marks it served',
    body: 'Each meal is ticked off by the mess owner. Your ledger and theirs now say the same thing.',
    tone: 'bg-leaf-50 text-leaf-800',
  },
  {
    title: 'Mismatches become disputes',
    body: 'If a paused meal is marked served, a dispute opens automatically. Corrections are logged clearly without erasing your meal history.',
    tone: 'bg-turmeric-50 text-turmeric-800',
  },
] as const
