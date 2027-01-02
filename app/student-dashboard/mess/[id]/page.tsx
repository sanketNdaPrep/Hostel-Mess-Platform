import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { MessDetailView } from '@/components/mess-detail/mess-detail-view'
import { fetchMessDetail, parseMessId } from '@/lib/discovery/mess-detail'
import { getIstDateTime } from '@/lib/ledger/ist'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'Mess details', ...PRIVATE_PAGE_METADATA }

export default async function MessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole('student')
  const { id } = await params
  const messId = parseMessId(id)
  if (!messId) notFound()

  const supabase = await createClient()
  const [result, profile, pendingRemoval] = await Promise.all([
    fetchMessDetail(supabase, messId),
    // Only for the profile button; a failed read just shows the neutral initial.
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    // Row-level security shows only this student's own requests; a failed read just shows the button again.
    supabase
      .from('listing_requests')
      .select('id')
      .eq('mess_id', messId)
      .eq('kind', 'removal')
      .eq('status', 'pending')
      .limit(1),
  ])
  if (result.state === 'not-found') notFound()
  // A failed load throws so the segment's error boundary shows a retry instead of a wrong "not found".
  if (result.state === 'error') throw new Error('Mess details could not be loaded.')

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={profile.data?.full_name ?? null} />
      <MessDetailView
        detail={result.detail}
        warnings={result.warnings}
        now={getIstDateTime()}
        hasPendingRemoval={(pendingRemoval.data?.length ?? 0) > 0}
      />
    </div>
  )
}
