'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { MapPin, Search } from 'lucide-react'
import { MessCard } from '@/components/discovery/mess-card'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { DiscoveryMess } from '@/lib/discovery/types'

type DiscoveryResultsProps = {
  loadError: boolean
  showPlanWarning: boolean
  filteredMesses: DiscoveryMess[]
  /** Listings loaded before the client-side filters are applied. */
  totalCount: number
  discoveryMode: 'fallback' | 'nearby'
  locationState: 'idle' | 'loading' | 'ready' | 'error'
  filtersActive: boolean
  hasMoreResults: boolean
  isLoadingMore: boolean
  loadMoreError: string | null
  onClearFilters: () => void
  onFindNearby: () => void
  onLoadMore: () => void
}

export function DiscoveryResults({
  loadError,
  showPlanWarning,
  filteredMesses,
  totalCount,
  discoveryMode,
  locationState,
  filtersActive,
  hasMoreResults,
  isLoadingMore,
  loadMoreError,
  onClearFilters,
  onFindNearby,
  onLoadMore,
}: DiscoveryResultsProps) {
  const shouldReduceMotion = useReducedMotion() !== false

  return (
    <>
      {loadError ? (
        <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-700">
            <Search className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-stone-900">Listings could not be loaded</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-stone-600">
            The discovery service is temporarily unavailable. Please refresh the page to try again.
          </p>
        </Card>
      ) : (
        <>
          {showPlanWarning ? (
            <p role="status" className="mb-5 rounded-xl border border-turmeric-200 bg-turmeric-50 px-4 py-3 text-sm text-turmeric-800">
              Some plan prices could not be loaded. Mess listings are still available below.
            </p>
          ) : null}

          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-stone-800">
              {filteredMesses.length} {filteredMesses.length === 1 ? 'result' : 'results'}
            </h2>
            {filtersActive ? (
              <Button variant="ghost" size="sm" onClick={onClearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>

          {filteredMesses.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence initial={false} mode="popLayout">
                {filteredMesses.map((mess, position) => (
                  <motion.div
                    key={mess.id}
                    className="h-full"
                    layout={shouldReduceMotion ? false : 'position'}
                    exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -6 }}
                    transition={{
                      layout: { duration: 0.18, ease: [0.23, 1, 0.32, 1] },
                      opacity: { duration: 0.14 },
                      y: { duration: 0.14 },
                    }}
                  >
                    <MessCard mess={mess} index={position % 6} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : totalCount > 0 ? (
            <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-stone-100 text-stone-500">
                <Search className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-stone-900">No messes match those filters</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-stone-600">
                Try a different food preference or increase your price range.
              </p>
              <Button className="mt-5" variant="outline" onClick={onClearFilters}>
                Clear filters
              </Button>
            </Card>
          ) : (
            <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-leaf-50 text-primary">
                <MapPin className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-stone-900">{discoveryMode === 'fallback' ? 'No approved messes available yet' : 'No messes found nearby'}</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-stone-600">
                {discoveryMode === 'fallback'
                  ? 'New approved listings will appear here as mess owners join the platform.'
                  : 'Try increasing your search radius. A mess will appear only when it has saved coordinates and serves your location.'}
              </p>
              {discoveryMode === 'nearby' && locationState !== 'ready' ? <Button className="mt-5" onClick={onFindNearby}>Use my location</Button> : null}
            </Card>
          )}
          {hasMoreResults ? (
            <div className="mt-7 flex justify-center">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 min-w-40"
                onClick={onLoadMore}
                disabled={isLoadingMore}
              >
                {isLoadingMore ? 'Loading more…' : 'Show more messes'}
              </Button>
            </div>
          ) : null}
          {loadMoreError ? (
            <p role="alert" className="mt-4 text-center text-sm font-medium text-rose-700">
              {loadMoreError}
            </p>
          ) : null}
        </>
        )}
    </>
  )
}
