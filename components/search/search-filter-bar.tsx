'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, LocateFixed, Star } from 'lucide-react'
import {
  MIN_RATING_OPTIONS,
  NEAR_RADIUS_OPTIONS_KM,
  SEARCH_SORTS,
  SEARCH_SORT_LABELS,
  activeFilterCount,
  buildSearchHref,
  defaultSort,
  withChange,
  type SearchState,
} from '@/lib/discovery/search/params'
import { cn } from '@/utils/cn'

const chipClass =
  'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60 sm:h-10'
const chipOff = 'border-warmborder bg-white text-ink-700 hover:border-stone-300 hover:bg-canvas'
const chipOn = 'border-primary bg-primary text-primary-foreground'
const selectClass =
  'h-11 w-full rounded-xl border border-warmborder bg-white px-3 text-sm font-medium text-ink-950 outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 sm:h-10'

type Locate = 'idle' | 'asking' | 'denied' | 'unavailable'

/**
 * Filter chips and menus. Each choice changes the address, and the server page reads the address again,
 * so there is no second copy of the filters to keep in step.
 */
export function SearchFilterBar({ state, zones }: { state: SearchState; zones: string[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [locate, setLocate] = useState<Locate>('idle')
  const filters = activeFilterCount(state)
  const near = state.near

  function apply(change: Partial<SearchState>) {
    startTransition(() => {
      router.push(buildSearchHref(withChange(state, change)), { scroll: false })
    })
  }

  function toggleNear() {
    if (state.near) {
      apply({ near: null, sort: state.sort === 'distance' ? 'relevance' : state.sort })
      return
    }
    if (!('geolocation' in navigator)) {
      setLocate('unavailable')
      return
    }
    setLocate('asking')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocate('idle')
        const near = { lat: position.coords.latitude, lng: position.coords.longitude, radiusKm: 5 }
        apply({ near, sort: defaultSort(near) })
      },
      (error) => setLocate(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  return (
    <section aria-label="Filters and sorting" aria-busy={pending} className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Quick filters">
        <button
          type="button"
          aria-pressed={state.food === 'veg'}
          onClick={() => apply({ food: state.food === 'veg' ? null : 'veg' })}
          className={cn(chipClass, state.food === 'veg' ? chipOn : chipOff)}
        >
          Veg
        </button>
        <button
          type="button"
          aria-pressed={state.food === 'non_veg'}
          onClick={() => apply({ food: state.food === 'non_veg' ? null : 'non_veg' })}
          className={cn(chipClass, state.food === 'non_veg' ? chipOn : chipOff)}
        >
          Non-veg
        </button>
        {MIN_RATING_OPTIONS.map((rating) => (
          <button
            key={rating}
            type="button"
            aria-pressed={state.minRating === rating}
            aria-label={'Rating ' + rating.toFixed(1) + ' and above on Google'}
            onClick={() => apply({ minRating: state.minRating === rating ? null : rating })}
            className={cn(chipClass, state.minRating === rating ? chipOn : chipOff)}
          >
            <Star className="h-3.5 w-3.5" aria-hidden="true" />
            {rating.toFixed(1)}+
          </button>
        ))}
        <button
          type="button"
          aria-pressed={Boolean(state.near)}
          disabled={locate === 'asking'}
          onClick={toggleNear}
          className={cn(chipClass, state.near ? chipOn : chipOff)}
        >
          {locate === 'asking' ? (
            <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          )}
          Near me
        </button>
        {filters > 0 ? (
          <button
            type="button"
            onClick={() => apply({ food: null, minRating: null, zone: null, near: null, sort: state.sort === 'distance' ? 'relevance' : state.sort })}
            className={cn(chipClass, 'border-transparent bg-transparent text-primary hover:bg-canvas')}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {near ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Distance from you">
          <span className="text-sm text-ink-700">Within</span>
          {NEAR_RADIUS_OPTIONS_KM.map((km) => (
            <button
              key={km}
              type="button"
              aria-pressed={near.radiusKm === km}
              onClick={() => apply({ near: { ...near, radiusKm: km } })}
              className={cn(chipClass, near.radiusKm === km ? chipOn : chipOff)}
            >
              {km} km
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {zones.length > 0 ? (
          <div>
            <label htmlFor="search-zone" className="sr-only">
              Area of Ranchi
            </label>
            <select
              id="search-zone"
              value={state.zone ?? ''}
              onChange={(event) => apply({ zone: event.target.value || null })}
              className={selectClass}
            >
              <option value="">All areas of Ranchi</option>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
              {state.zone && !zones.includes(state.zone) ? <option value={state.zone}>{state.zone}</option> : null}
            </select>
          </div>
        ) : null}
        <div className={zones.length === 0 ? 'sm:col-span-2' : undefined}>
          <label htmlFor="search-sort" className="sr-only">
            Sort results
          </label>
          <select
            id="search-sort"
            value={state.sort}
            onChange={(event) => {
              const sort = SEARCH_SORTS.find((option) => option === event.target.value)
              if (sort) apply({ sort })
            }}
            className={selectClass}
          >
            {SEARCH_SORTS.filter((sort) => sort !== 'distance' || state.near).map((sort) => (
              <option key={sort} value={sort}>
                Sort: {SEARCH_SORT_LABELS[sort]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div role="status" aria-live="polite" className="text-xs text-ink-500">
        {locate === 'denied'
          ? 'Location is blocked in your browser. Allow it for this site to sort by distance.'
          : locate === 'unavailable'
            ? 'Your location could not be found. Check that location is on and try again.'
            : state.food
              ? 'The diet filter shows only listings where the diet is known.'
              : null}
      </div>
    </section>
  )
}
