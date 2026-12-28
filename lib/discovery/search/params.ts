import type { Database } from '@/types/database'

/** Everything about one search lives in the address bar, so a result page can be shared, bookmarked and reloaded. */
export const SEARCH_PATH = '/student-dashboard/search'
export const SEARCH_PAGE_SIZE = 20

const MAX_QUERY_LENGTH = 100
const MAX_PAGE = 50

export const SEARCH_SORTS = ['relevance', 'rating', 'reviews', 'distance', 'name'] as const
export type SearchSort = (typeof SEARCH_SORTS)[number]

export const SEARCH_SORT_LABELS: Record<SearchSort, string> = {
  relevance: 'Relevance',
  rating: 'Rating: high to low',
  reviews: 'Most reviewed',
  distance: 'Distance: near to far',
  name: 'Name: A to Z',
}

export const MIN_RATING_OPTIONS = [3.5, 4, 4.5] as const
export const NEAR_RADIUS_OPTIONS_KM = [1, 3, 5, 10] as const
const DEFAULT_NEAR_RADIUS_KM = 5

export type SearchFood = 'veg' | 'non_veg'

export type SearchNear = { lat: number; lng: number; radiusKm: number }

export type SearchState = {
  q: string
  food: SearchFood | null
  minRating: number | null
  zone: string | null
  sort: SearchSort
  near: SearchNear | null
  page: number
}

type RawParams = Record<string, string | string[] | undefined>

function first(raw: RawParams, key: string): string | undefined {
  const value = raw[key]
  return Array.isArray(value) ? value[0] : value
}

function finiteNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** Trim, collapse spaces and cap the length. Never throws: a bad address-bar value just means "no search text". */
export function cleanQuery(value: string | undefined | null): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH)
}

export function defaultSort(near: SearchNear | null): SearchSort {
  return near ? 'distance' : 'relevance'
}

/** Reads the address bar leniently. Anything unusual falls back to the default instead of failing the page. */
export function parseSearchParams(raw: RawParams): SearchState {
  const foodValue = first(raw, 'food')
  const food: SearchFood | null = foodValue === 'veg' || foodValue === 'non_veg' ? foodValue : null

  const ratingValue = finiteNumber(first(raw, 'rating'))
  const minRating = MIN_RATING_OPTIONS.find((option) => option === ratingValue) ?? null

  const zoneValue = cleanQuery(first(raw, 'zone')).slice(0, 40)
  const zone = zoneValue === '' ? null : zoneValue

  const lat = finiteNumber(first(raw, 'lat'))
  const lng = finiteNumber(first(raw, 'lng'))
  const radiusValue = finiteNumber(first(raw, 'km'))
  const near: SearchNear | null =
    lat !== null && lng !== null && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
      ? {
          lat,
          lng,
          radiusKm: NEAR_RADIUS_OPTIONS_KM.find((option) => option === radiusValue) ?? DEFAULT_NEAR_RADIUS_KM,
        }
      : null

  const sortValue = first(raw, 'sort')
  let sort = SEARCH_SORTS.find((option) => option === sortValue) ?? defaultSort(near)
  // Sorting by distance means nothing without a position.
  if (sort === 'distance' && !near) sort = 'relevance'

  const pageValue = finiteNumber(first(raw, 'page'))
  const page = pageValue !== null && Number.isInteger(pageValue) ? Math.min(Math.max(pageValue, 1), MAX_PAGE) : 1

  return { q: cleanQuery(first(raw, 'q')), food, minRating, zone, sort, near, page }
}

export function emptySearchState(): SearchState {
  return { q: '', food: null, minRating: null, zone: null, sort: 'relevance', near: null, page: 1 }
}

/** About 110 m. Enough for "near me" and it keeps the address bar short. */
function roundCoordinate(value: number): string {
  return value.toFixed(3)
}

/** The address for a search. Default values are left out so the same search always has the same address. */
export function buildSearchHref(state: SearchState): string {
  const params = new URLSearchParams()
  if (state.q) params.set('q', state.q)
  if (state.food) params.set('food', state.food)
  if (state.minRating !== null) params.set('rating', String(state.minRating))
  if (state.zone) params.set('zone', state.zone)
  if (state.near) {
    params.set('lat', roundCoordinate(state.near.lat))
    params.set('lng', roundCoordinate(state.near.lng))
    if (state.near.radiusKm !== DEFAULT_NEAR_RADIUS_KM) params.set('km', String(state.near.radiusKm))
  }
  if (state.sort !== defaultSort(state.near)) params.set('sort', state.sort)
  if (state.page > 1) params.set('page', String(state.page))
  const query = params.toString()
  return query ? SEARCH_PATH + '?' + query : SEARCH_PATH
}

/** Changing any filter or the text goes back to the first page. */
export function withChange(state: SearchState, change: Partial<SearchState>): SearchState {
  return { ...state, page: 1, ...change }
}

export function activeFilterCount(state: SearchState): number {
  return [state.food, state.minRating, state.zone, state.near].filter((value) => value !== null).length
}

export type SearchRpcArgs = Database['public']['Functions']['search_messes']['Args']

/** Arguments for `search_messes`. The database validates them again; this only leaves out what was not chosen. */
export function toRpcArgs(state: SearchState): SearchRpcArgs {
  const args: SearchRpcArgs = {
    p_sort: state.sort,
    p_limit: SEARCH_PAGE_SIZE,
    p_offset: (state.page - 1) * SEARCH_PAGE_SIZE,
  }
  if (state.q) args.p_query = state.q
  if (state.food) args.p_food = state.food
  if (state.minRating !== null) args.p_min_rating = state.minRating
  if (state.zone) args.p_zone = state.zone
  if (state.near) {
    args.p_lat = state.near.lat
    args.p_lng = state.near.lng
    args.p_radius_km = state.near.radiusKm
  }
  return args
}
