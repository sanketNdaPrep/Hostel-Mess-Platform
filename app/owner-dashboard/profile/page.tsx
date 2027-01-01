import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { OwnerIdentity } from '@/components/owner-profile/owner-identity'
import { OwnerProfileHeader } from '@/components/owner-profile/owner-profile-header'
import { ChangePasswordCard } from '@/components/account/change-password-card'
import { SectionNav } from '@/components/account/section-nav'
import { OwnerDetailsSection } from '@/components/owner-profile/owner-details-section'
import { OwnerNotificationsSection } from '@/components/owner-profile/owner-notifications-section'
import { MessProfileSection } from '@/components/owner-profile/mess-profile-section'
import { fetchProfileDetails } from '@/lib/profile/fetch-details'
import { fetchOwnerProfile } from '@/lib/profile/fetch-owner-profile'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'Owner profile', ...PRIVATE_PAGE_METADATA }

export default async function OwnerProfilePage() {
  const user = await requireRole('mess_owner')
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const claimedEmail = claimsData?.claims.email
  const email = typeof claimedEmail === 'string' && claimedEmail.length > 0 ? claimedEmail : null

  // A failed mess read throws to this route's error boundary; smaller failures come back as warnings.
  const [data, detailsResult] = await Promise.all([
    fetchOwnerProfile(supabase, user.id, email),
    fetchProfileDetails(supabase, user.id),
  ])

  return (
    <div className="min-h-screen bg-background">
      <OwnerProfileHeader ownerName={data.fullName} />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div>
          <Link
            href="/owner-dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">My profile</h1>
          <p className="mt-1 text-sm text-ink-500">Your account, your mess and the students who eat with you.</p>
        </div>

        {data.warnings.length > 0 ? (
          <div role="status" className="rounded-2xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
            {data.warnings.map((warning) => <p key={warning}>{warning}</p>)}
          </div>
        ) : null}

        <OwnerIdentity data={data} userId={user.id} avatarUrl={detailsResult.avatarUrl} />
        <SectionNav
          links={[
            { href: '#details', label: 'Details' },
            { href: '#mess', label: 'My mess' },
            { href: '#notifications', label: 'Notifications' },
            { href: '#security', label: 'Security' },
          ]}
        />
        <OwnerDetailsSection fullName={data.fullName} email={data.email} details={detailsResult.details} loadError={detailsResult.error} />

        <div id="mess" className="grid scroll-mt-4 gap-8">
          {data.messes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-warmborder bg-white p-6 text-center">
              <p className="font-semibold text-ink-950">No mess to show yet</p>
              <p className="mt-1 text-sm text-ink-500">Your mess and student numbers appear here once it is set up.</p>
              <Link
                href="/owner-dashboard"
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white no-underline hover:brightness-95"
              >
                Go to the dashboard
              </Link>
            </div>
          ) : (
            data.messes.map((mess) => <MessProfileSection key={mess.id} mess={mess} />)
          )}
        </div>

        <OwnerNotificationsSection />
        <ChangePasswordCard />
      </main>
    </div>
  )
}
