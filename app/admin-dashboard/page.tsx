import type { Metadata } from 'next'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { ShieldCheck, Users } from 'lucide-react'
import { LogoMark } from '@/components/brand/logo'
import { ApproveOwnerButton } from '@/components/admin-dashboard/approve-owner-button'
import { DisputesPanel } from '@/components/admin-dashboard/disputes-panel'
import { ListingRequestsPanel } from '@/components/admin-dashboard/listing-requests-panel'
import { AdminDashboardTabs } from '@/components/admin-dashboard/admin-dashboard-tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'
import type { ListingRequestRow, OpenDispute } from './actions'

export const metadata: Metadata = { title: 'Admin dashboard', ...PRIVATE_PAGE_METADATA }

export default async function AdminDashboardPage() {
  await requireRole('admin')
  const supabase = await createClient()
  const [applicationResult, disputeResult, listingResult] = await Promise.all([
    supabase.rpc('admin_list_pending_owner_applications'),
    supabase.rpc('admin_list_open_disputes'),
    supabase.rpc('admin_list_listing_requests'),
  ])
  const applications = applicationResult.data
  const disputes = (disputeResult.data ?? []) as OpenDispute[]
  const listingRequests = (listingResult.data ?? []) as ListingRequestRow[]
  const pendingListingCount = listingRequests.filter((row) => row.status === 'pending').length

  const applicationContent = applicationResult.error ? (
    <Card className="border-rose-200"><CardHeader><CardTitle>Applications could not be loaded</CardTitle><CardDescription>The secure review service returned an error. Refresh or try again later.</CardDescription></CardHeader></Card>
  ) : applications && applications.length > 0 ? (
    <div className="grid gap-4">{applications.map((application) => (
      <Card key={application.application_id} className="overflow-hidden border-warmborder shadow-card">
        <CardContent className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold tracking-tight text-ink-950">{application.mess_name}</h2><span className="rounded-full bg-turmeric-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-turmeric-800">Pending</span></div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="min-w-0"><dt className="text-xs font-semibold text-ink-500">Applicant email</dt><dd className="mt-1 break-all font-medium text-ink-700">{application.email}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">UPI ID</dt><dd className="mt-1 break-all font-medium text-ink-700">{application.upi_id}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">Phone number</dt><dd className="mt-1 font-medium text-ink-700">{application.phone_number}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-ink-500">Submitted</dt><dd className="mt-1 font-medium text-ink-700">{new Date(application.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</dd></div>
            </dl>
          </div>
          <div className="sm:min-w-48"><ApproveOwnerButton userId={application.user_id} applicationId={application.application_id} /></div>
        </CardContent>
      </Card>
    ))}</div>
  ) : (
    <Card className="border-dashed border-warmborder bg-white/60 shadow-none"><CardContent className="flex flex-col items-center px-6 py-16 text-center"><span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-leaf-50 text-leaf-700"><ShieldCheck className="h-7 w-7" aria-hidden="true" /></span><h2 className="text-lg font-bold text-ink-900">You’re all caught up.</h2><p className="mt-2 max-w-md text-sm leading-6 text-ink-700">There are no pending owner applications right now.</p></CardContent></Card>
  )

  return <main className="min-h-[calc(100vh-4rem)] bg-canvas px-4 py-8 sm:px-6 sm:py-12"><div className="mx-auto max-w-6xl">
    <header className="mb-8 flex flex-col gap-4 border-b border-warmborder pb-6 sm:flex-row sm:items-end sm:justify-between"><div>
      <p className="flex items-center gap-2 text-xs font-bold text-leaf-700"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Platform administration</p>
      <div className="mt-3 flex items-center gap-3"><LogoMark size={44} /><h1 className="text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">Command center</h1></div>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-700">Review owner applications, resolve meal-ledger disputes and decide claims or removals of imported listings.</p>
    </div><div className="inline-flex items-center gap-2 self-start rounded-2xl bg-ink-900 px-4 py-3 text-sm font-semibold text-white shadow-card sm:self-auto"><Users className="h-4 w-4 text-brand-400" aria-hidden="true" />{applications?.length ?? 0} pending applications</div></header>
    <AdminDashboardTabs applications={applicationContent} disputes={<DisputesPanel disputes={disputes} loadError={Boolean(disputeResult.error)} />} listings={<ListingRequestsPanel requests={listingRequests} loadError={Boolean(listingResult.error)} />} disputeCount={disputes.length} listingCount={pendingListingCount} />
  </div></main>
}
