import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Search } from 'lucide-react'
import { ClaimResults } from '@/components/owner-claim/claim-results'
import { MyRequestsList } from '@/components/owner-claim/my-requests-list'
import { OwnerProfileHeader } from '@/components/owner-profile/owner-profile-header'
import { fetchSearch } from '@/lib/discovery/search/fetch'
import { parseSearchParams } from '@/lib/discovery/search/params'
import { fetchMyListingRequests } from '@/lib/listings/fetch-claim'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'Claim your listing', ...PRIVATE_PAGE_METADATA }

const MIN_QUERY_LENGTH = 2

export default async function ClaimListingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireRole('mess_owner')
  // Only the words typed in the box are used; every other filter stays at its default.
  const raw = await searchParams
  const state = parseSearchParams({ q: raw.q })
  const searched = state.q.length >= MIN_QUERY_LENGTH

  const supabase = await createClient()
  const [outcome, mine, profile] = await Promise.all([
    searched ? fetchSearch(supabase, state) : Promise.resolve(null),
    fetchMyListingRequests(supabase),
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ])

  const unclaimed = outcome?.state === 'ok' ? outcome.results.filter((result) => result.adminManaged) : []
  const pendingClaimIds = new Set(
    mine.requests.filter((request) => request.kind === 'claim' && request.status === 'pending').map((request) => request.messId),
  )

  return (
    <div className="min-h-screen bg-background">
      <OwnerProfileHeader ownerName={profile.data?.full_name ?? null} />
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div>
          <Link
            href="/owner-dashboard"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
          </Link>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">Claim your listing</h1>
          <p className="mt-2 text-sm leading-6 text-ink-700">
            Many Ranchi messes are already listed from public sources. If yours is one of them, claim it. The admin calls the phone number printed in the
            listing to confirm it is yours, then the listing moves to your dashboard.
          </p>
        </div>

        <form action="/owner-dashboard/claim" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="claim-q" className="sr-only">Mess name or area</label>
          <input
            id="claim-q"
            name="q"
            type="search"
            defaultValue={state.q}
            maxLength={80}
            placeholder="Your mess name or area"
            autoComplete="off"
            className="min-h-11 w-full rounded-lg border border-warmborder bg-white px-3 text-base text-ink-900 shadow-sm outline-none transition placeholder:text-ink-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 sm:text-sm"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </button>
        </form>
        {state.q.length > 0 && !searched ? (
          <p role="status" className="-mt-5 text-xs text-ink-500">Type at least {MIN_QUERY_LENGTH} letters.</p>
        ) : null}

        {outcome?.state === 'error' ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            The search could not be completed. Try again in a moment.
          </p>
        ) : (
          <ClaimResults results={unclaimed} pendingClaimIds={pendingClaimIds} searched={searched} />
        )}

        <section aria-labelledby="my-requests-heading" className="space-y-3">
          <h2 id="my-requests-heading" className="text-lg font-bold text-ink-950">Your requests</h2>
          {mine.error ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              Your requests could not be loaded. Refresh the page to try again.
            </p>
          ) : (
            <MyRequestsList requests={mine.requests} />
          )}
        </section>
      </main>
    </div>
  )
}
