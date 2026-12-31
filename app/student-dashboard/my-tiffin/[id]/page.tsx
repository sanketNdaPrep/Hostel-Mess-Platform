import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { TrackerDetailView } from '@/components/my-tiffin/tracker-detail-view'
import { parseMessId } from '@/lib/discovery/mess-detail'
import { getIstDate } from '@/lib/ledger/ist'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { fetchTrackerDetail } from '@/lib/tracker/fetch'
import { parseMonthParam } from '@/lib/tracker/view'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'My tiffin', ...PRIVATE_PAGE_METADATA }

export default async function TrackerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ month?: string | string[] }>
}) {
  const user = await requireRole('student')
  const { id } = await params
  const trackerId = parseMessId(id) // any well-formed UUID
  if (!trackerId) notFound()
  const query = await searchParams
  const rawMonth = Array.isArray(query.month) ? query.month[0] : query.month

  const today = getIstDate()
  const supabase = await createClient()
  const [result, profile] = await Promise.all([
    fetchTrackerDetail(supabase, trackerId, today),
    // Only for the profile button; a failed read just shows the neutral initial.
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ])
  if (result.state === 'not-found') notFound()
  // A failed load throws so the segment's error boundary shows a retry instead of a wrong "not found".
  if (result.state === 'error') throw new Error('The tracker could not be loaded.')

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={profile.data?.full_name ?? null} />
      <TrackerDetailView tracker={result.tracker} status={result.status} month={parseMonthParam(rawMonth, today)} today={today} />
    </div>
  )
}
