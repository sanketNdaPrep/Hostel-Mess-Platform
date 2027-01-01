import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { DisputeCard } from '@/components/disputes/dispute-card'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { fetchStudentDisputes } from '@/lib/disputes/fetch'
import { isDisputeOpen } from '@/lib/profile/student-profile'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'My disputes', ...PRIVATE_PAGE_METADATA }

export default async function StudentDisputesPage() {
  const user = await requireRole('student')
  const supabase = await createClient()
  const [profileResult, result] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    fetchStudentDisputes(supabase, user.id),
  ])
  const openCount = result.disputes.filter((dispute) => isDisputeOpen(dispute.status)).length

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={profileResult.data?.full_name ?? null} />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div>
          <Link
            href="/student-dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">My disputes</h1>
          <p className="mt-1 text-sm text-ink-500">
            Meals you reported, and meals a mess marked served after you paused them. Your meal history is never edited; a decision is added to it as a new entry.
          </p>
        </div>

        {result.error ? (
          <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            <p className="font-bold">We couldn&apos;t load your disputes.</p>
            <p className="mt-1">Your meals and plan are safe. Please reload the page in a moment.</p>
          </div>
        ) : (
          <>
            {result.warnings.length > 0 ? (
              <div role="status" className="rounded-2xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
                {result.warnings.map((warning) => <p key={warning}>{warning}</p>)}
              </div>
            ) : null}

            {result.disputes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-warmborder bg-white p-6 text-center text-sm text-ink-500">
                <p className="font-semibold text-ink-900">No disputes. That is good news.</p>
                <p className="mt-1">
                  If a meal never reached you, use &ldquo;I wasn&apos;t served&rdquo; on your dashboard within 48 hours. If a mess marks a meal served after you paused it, a dispute opens by itself and appears here.
                </p>
                <Link
                  href="/student-dashboard#meals"
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white no-underline hover:opacity-90"
                >
                  Go to my meals
                </Link>
              </div>
            ) : (
              <>
                <p className="text-sm font-semibold text-ink-900" aria-live="polite">
                  {openCount > 0
                    ? openCount + (openCount === 1 ? ' dispute is' : ' disputes are') + ' waiting for a reviewer.'
                    : 'All your disputes have been decided.'}
                </p>
                <ul className="grid gap-4">
                  {result.disputes.map((dispute) => <DisputeCard key={dispute.id} dispute={dispute} />)}
                </ul>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
