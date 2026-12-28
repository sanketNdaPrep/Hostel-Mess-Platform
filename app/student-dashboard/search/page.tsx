import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { DiscoveryHeader } from '@/components/discovery/discovery-header'
import { SearchBox } from '@/components/search/search-box'
import { SearchFilterBar } from '@/components/search/search-filter-bar'
import { SearchErrorPanel, SearchResultsView } from '@/components/search/search-results-view'
import { fetchSearch } from '@/lib/discovery/search/fetch'
import { buildSearchHref, parseSearchParams } from '@/lib/discovery/search/params'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = { title: 'Search messes', ...PRIVATE_PAGE_METADATA }

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireRole('student')
  const state = parseSearchParams(await searchParams)

  const supabase = await createClient()
  const [outcome, profile] = await Promise.all([
    fetchSearch(supabase, state),
    // Only for the profile button; a failed read just shows the neutral initial.
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
  ])

  return (
    <div className="min-h-screen bg-background">
      <DiscoveryHeader studentName={profile.data?.full_name ?? null} />
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-16 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <Link
          href="/student-dashboard#discover"
          className="inline-flex h-11 items-center gap-2 text-sm font-semibold text-ink-700 no-underline hover:text-ink-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to your dashboard
        </Link>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">Find a mess or tiffin service</h1>

        {/* A new key gives the box the text of the address again after Back and Forward. */}
        <SearchBox key={state.q} base={state} initialQuery={state.q} size="hero" />

        <SearchFilterBar state={state} zones={outcome.state === 'ok' ? outcome.zones : []} />

        {outcome.state === 'ok' ? (
          <>
            {outcome.warnings.length > 0 ? (
              <p className="rounded-xl bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800" role="status">
                Some details could not be loaded ({outcome.warnings.join(', ')}). The results are still correct.
              </p>
            ) : null}
            <SearchResultsView state={state} results={outcome.results} total={outcome.total} />
          </>
        ) : (
          <SearchErrorPanel retryHref={buildSearchHref(state)} />
        )}
      </main>
    </div>
  )
}
