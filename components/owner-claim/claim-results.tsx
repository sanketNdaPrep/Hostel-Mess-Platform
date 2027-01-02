import { HandHelping, MapPin, SearchX } from 'lucide-react'
import { ListingRequestDialog } from '@/components/listings/listing-request-dialog'
import type { SearchResult } from '@/lib/discovery/search/results'

/** Unclaimed imported listings that match the owner's search, each with a claim button. */
export function ClaimResults({ results, pendingClaimIds, searched }: { results: SearchResult[]; pendingClaimIds: ReadonlySet<string>; searched: boolean }) {
  if (!searched) return null
  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-warmborder bg-white/60 px-6 py-10 text-center">
        <SearchX className="h-7 w-7 text-ink-500" aria-hidden="true" />
        <h2 className="text-base font-bold text-ink-900">No unclaimed listing matches</h2>
        <p className="max-w-sm text-sm leading-6 text-ink-700">
          Try a shorter name or only the area. If your mess is not listed at all, you do not need to claim anything: set it up from your dashboard.
        </p>
      </div>
    )
  }
  return (
    <ul className="grid gap-3">
      {results.map((result) => {
        const place = [result.areaLabel, result.zone].filter((part): part is string => Boolean(part)).join(' · ')
        const pending = pendingClaimIds.has(result.id)
        return (
          <li key={result.id} className="flex flex-col gap-3 rounded-2xl border border-warmborder bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="break-words text-base font-bold text-ink-950">{result.name}</h3>
              {place ? (
                <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-700">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 break-words">{place}</span>
                </p>
              ) : null}
            </div>
            {pending ? (
              <p role="status" className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-ink-700">Claim sent. Waiting for the admin.</p>
            ) : (
              <ListingRequestDialog
                messId={result.id}
                messName={result.name}
                kind="claim"
                triggerLabel="Claim this listing"
                triggerIcon={<HandHelping className="h-4 w-4" aria-hidden="true" />}
                triggerVariant="default"
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
