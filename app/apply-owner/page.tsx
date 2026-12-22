import type { Metadata } from 'next'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { OwnerApplicationForm } from '@/components/apply-owner/application-form'
import { requireRole } from '@/utils/supabase/require-role'

export const metadata: Metadata = { title: 'Become a mess partner', ...PRIVATE_PAGE_METADATA }

export default async function ApplyOwnerPage() {
  await requireRole('student')

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[var(--canvas)] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Hostel Mess Platform</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">Become a mess partner</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-600">Start your listing in a minute. Add your address, plans, meal times, pin and payment QR from your owner dashboard and your mess goes live automatically. Ratings from real students then decide how widely it is shown.</p>
        </div>
        <OwnerApplicationForm />
      </div>
    </main>
  )
}
