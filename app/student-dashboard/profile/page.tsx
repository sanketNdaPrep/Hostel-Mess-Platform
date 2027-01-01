import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ChangePasswordCard } from '@/components/account/change-password-card'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { MyTiffinSection } from '@/components/my-tiffin/my-tiffin-section'
import { DetailsSection } from '@/components/student-profile/details-section'
import { NotificationsSection } from '@/components/student-profile/notifications-section'
import { ProfileNav } from '@/components/student-profile/profile-nav'
import { ProfileSummary } from '@/components/student-profile/profile-summary'
import { PlansSection } from '@/components/student-profile/plans-section'
import { DisputeList, PaymentHistory } from '@/components/student-profile/history-sections'
import { getIstDate } from '@/lib/ledger/ist'
import { fetchProfileDetails } from '@/lib/profile/fetch-details'
import { fetchStudentProfile } from '@/lib/profile/fetch-student-profile'
import { fetchActiveTrackers } from '@/lib/tracker/fetch'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'My profile', ...PRIVATE_PAGE_METADATA }

export default async function StudentProfilePage() {
  const user = await requireRole('student')
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const claimedEmail = claimsData?.claims.email
  const email = typeof claimedEmail === 'string' && claimedEmail.length > 0 ? claimedEmail : null

  // A failed subscription read throws to this route's error boundary; smaller failures come back as warnings.
  const today = getIstDate()
  const [data, trackerResult, detailsResult] = await Promise.all([
    fetchStudentProfile(supabase, user.id, email, today),
    fetchActiveTrackers(supabase, today),
    fetchProfileDetails(supabase, user.id),
  ])

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={data.fullName} />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div>
          <Link
            href="/student-dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">My profile</h1>
          <p className="mt-1 text-sm text-ink-500">Your account, your plans and everything that is yours on HostelMess.</p>
        </div>

        {data.warnings.length > 0 ? (
          <div role="status" className="rounded-2xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
            {data.warnings.map((warning) => <p key={warning}>{warning}</p>)}
          </div>
        ) : null}

        <ProfileSummary data={data} userId={user.id} avatarUrl={detailsResult.avatarUrl} />
        <ProfileNav />
        <DetailsSection fullName={data.fullName} email={data.email} details={detailsResult.details} loadError={detailsResult.error} />
        <PlansSection plans={data.plans} />
        <MyTiffinSection trackers={trackerResult.trackers} loadError={trackerResult.error} />
        <PaymentHistory payments={data.payments} />
        <DisputeList disputes={data.disputes} />
        <NotificationsSection />
        <ChangePasswordCard />
      </main>
    </div>
  )
}
