import Link from 'next/link'
import { ChevronLeft, ChevronRight, SearchX, TriangleAlert } from 'lucide-react'
import { CustomMessCard } from '@/components/my-tiffin/track-mess-link'
import { SearchResultCard } from '@/components/search/search-result-card'
import { buttonVariants } from '@/components/ui/button'
import {
  SEARCH_PAGE_SIZE,
  activeFilterCount,
  buildSearchHref,
  emptySearchState,
  type SearchState,
} from '@/lib/discovery/search/params'
import { pageRange, type SearchResult } from '@/lib/discovery/search/results'
import { cn } from '@/utils/cn'

function describeSearch(state: SearchState, total: number): string {
  const places = total === 1 ? '1 place' : total.toLocaleString('en-IN') + ' places'
  if (state.q) return places + ' for “' + state.q + '”'
  return places + ' in Ranchi'
}

export function SearchResultsView({
  state,
  results,
  total,
}: {
  state: SearchState
  results: SearchResult[]
  total: number
}) {
  const hasFilters = activeFilterCount(state) > 0
  const range = pageRange(state.page, SEARCH_PAGE_SIZE, total)

  if (results.length === 0) {
    const pastTheEnd = state.page > 1
    return (
      <div className="rounded-3xl border border-dashed border-warmborder bg-white px-5 py-12 text-center" role="status">
        <SearchX className="mx-auto h-9 w-9 text-ink-500" aria-hidden="true" />
        <h2 className="mt-4 font-display text-xl font-extrabold tracking-tight text-ink-950">
          {pastTheEnd ? 'That page has no results' : 'No matching places'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-700">
          {pastTheEnd
            ? 'The list is shorter than that. Go back to the first page.'
            : hasFilters
              ? 'Nothing matches these words with the filters on. Try removing a filter or using fewer words.'
              : 'Try fewer or simpler words, for example a dish like “thali”, an area like “Lalpur”, or part of a name.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {pastTheEnd ? (
            <Link href={buildSearchHref({ ...state, page: 1 })} className={buttonVariants() + ' no-underline'}>
              First page
            </Link>
          ) : hasFilters ? (
            <Link
              href={buildSearchHref({ ...emptySearchState(), q: state.q, sort: state.sort === 'distance' ? 'relevance' : state.sort })}
              className={buttonVariants() + ' no-underline'}
            >
              Clear filters
            </Link>
          ) : null}
          <Link href={buildSearchHref(emptySearchState())} className={buttonVariants({ variant: 'outline' }) + ' no-underline'}>
            Show all messes
          </Link>
        </div>
        <CustomMessCard className="mx-auto mt-8 max-w-xl text-left" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <p role="status" aria-live="polite" className="text-sm font-semibold text-ink-950">
        {describeSearch(state, total)}
        <span className="ml-2 font-normal text-ink-500">
          Showing {range.from}–{range.to}
        </span>
      </p>
      <h2 className="sr-only">Results</h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {results.map((result, index) => (
          <SearchResultCard key={result.id} result={result} query={state.q} index={index} />
        ))}
      </ul>
      {range.pages > 1 ? (
        <nav aria-label="Result pages" className="flex items-center justify-between gap-3 pt-2">
          <PageLink href={state.page > 1 ? buildSearchHref({ ...state, page: state.page - 1 }) : null} direction="previous" />
          <span className="text-sm text-ink-700">
            Page {state.page} of {range.pages}
          </span>
          <PageLink href={state.page < range.pages ? buildSearchHref({ ...state, page: state.page + 1 }) : null} direction="next" />
        </nav>
      ) : null}
      <CustomMessCard />
    </div>
  )
}

function PageLink({ href, direction }: { href: string | null; direction: 'previous' | 'next' }) {
  const label = direction === 'previous' ? 'Previous' : 'Next'
  const content = (
    <>
      {direction === 'previous' ? <ChevronLeft className="h-4 w-4" aria-hidden="true" /> : null}
      {label}
      {direction === 'next' ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : null}
    </>
  )
  if (!href) {
    return (
      <span aria-disabled="true" className={cn(buttonVariants({ variant: 'outline' }), 'pointer-events-none opacity-40')}>
        {content}
      </span>
    )
  }
  return (
    <Link href={href} rel={direction === 'previous' ? 'prev' : 'next'} className={buttonVariants({ variant: 'outline' }) + ' no-underline'}>
      {content}
    </Link>
  )
}

export function SearchErrorPanel({ retryHref }: { retryHref: string }) {
  return (
    <div className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-10 text-center" role="alert">
      <TriangleAlert className="mx-auto h-8 w-8 text-rose-700" aria-hidden="true" />
      <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight text-ink-950">Search is not working right now</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-700">
        Your subscription and meals are not affected. Please try again in a moment.
      </p>
      <Link href={retryHref} className={buttonVariants() + ' mt-5 no-underline'}>
        Try again
      </Link>
    </div>
  )
}
