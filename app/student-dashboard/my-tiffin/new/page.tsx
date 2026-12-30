import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { TrackerForm } from '@/components/my-tiffin/tracker-form'
import { parseMessId } from '@/lib/discovery/mess-detail'
import { getIstDate } from '@/lib/ledger/ist'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'Track a mess', ...PRIVATE_PAGE_METADATA }

export default async function NewTrackerPage({ searchParams }: { searchParams: Promise<{ mess?: string | string[] }> }) {
  const user = await requireRole('student')
  const params = await searchParams
  const rawMess = Array.isArray(params.mess) ? params.mess[0] : params.mess
  const messId = rawMess ? parseMessId(rawMess) : null

  const supabase = await createClient()
  const [profile, mess] = await Promise.all([
    // Only for the profile button; a failed read just shows the neutral initial.
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    // RLS decides which messes a student can see. A failed read falls back to the custom form.
    messId ? supabase.from('messes').select('id, name').eq('id', messId).maybeSingle() : Promise.resolve(null),
  ])
  const linked = mess && !mess.error && mess.data ? mess.data : null
  const lookupFailed = Boolean(rawMess) && !linked

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={profile.data?.full_name ?? null} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        <div>
          <Link
            href={linked ? '/student-dashboard/mess/' + linked.id : '/student-dashboard'}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {linked ? 'Back to the mess' : 'Back to dashboard'}
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">
            {linked ? 'Track this mess' : 'Add my own mess'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-700">
            A private calculator for your meals. Answer a few questions and it works out your end date, the meals you have left and
            what each meal costs. It is tracked by you and not verified by the mess.
          </p>
        </div>

        {lookupFailed ? (
          <p role="status" className="rounded-xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
            We could not find that mess, so you can add it as your own below.
          </p>
        ) : null}

        <TrackerForm messId={linked ? linked.id : null} messName={linked ? linked.name : null} today={getIstDate()} />
      </main>
    </div>
  )
}
