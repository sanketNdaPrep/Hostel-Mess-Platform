import { describe, expect, it } from 'vitest'
import {
  SEARCH_PAGE_SIZE,
  activeFilterCount,
  buildSearchHref,
  cleanQuery,
  emptySearchState,
  parseSearchParams,
  toRpcArgs,
  withChange,
} from '@/lib/discovery/search/params'

describe('parseSearchParams', () => {
  it('gives the defaults for an empty address', () => {
    expect(parseSearchParams({})).toEqual(emptySearchState())
  })

  it('reads every filter', () => {
    const state = parseSearchParams({ q: ' chicken   thali ', food: 'non_veg', rating: '4.5', zone: 'North Ranchi', sort: 'rating', page: '3' })
    expect(state).toMatchObject({ q: 'chicken thali', food: 'non_veg', minRating: 4.5, zone: 'North Ranchi', sort: 'rating', page: 3 })
  })

  it('ignores values that are not allowed instead of failing', () => {
    const state = parseSearchParams({ food: 'vegan', rating: '9', sort: 'cheapest', page: '-4', lat: 'abc', lng: '85' })
    expect(state).toEqual(emptySearchState())
  })

  it('uses the first value when a key repeats', () => {
    expect(parseSearchParams({ q: ['roti', 'dal'] }).q).toBe('roti')
  })

  it('caps the text and the page number', () => {
    expect(parseSearchParams({ q: 'a'.repeat(300) }).q).toHaveLength(100)
    expect(parseSearchParams({ page: '9999' }).page).toBe(50)
    expect(parseSearchParams({ page: '2.5' }).page).toBe(1)
  })

  it('needs both coordinates inside the world and defaults the radius and the sort', () => {
    expect(parseSearchParams({ lat: '23.37', lng: '85.33' }).near).toEqual({ lat: 23.37, lng: 85.33, radiusKm: 5 })
    expect(parseSearchParams({ lat: '23.37', lng: '85.33' }).sort).toBe('distance')
    expect(parseSearchParams({ lat: '123', lng: '85.33' }).near).toBeNull()
    expect(parseSearchParams({ lat: '23.37' }).near).toBeNull()
    expect(parseSearchParams({ lat: '23.37', lng: '85.33', km: '3' }).near?.radiusKm).toBe(3)
    expect(parseSearchParams({ lat: '23.37', lng: '85.33', km: '77' }).near?.radiusKm).toBe(5)
  })

  it('does not sort by distance without a position', () => {
    expect(parseSearchParams({ sort: 'distance' }).sort).toBe('relevance')
  })
})

describe('buildSearchHref', () => {
  it('leaves out defaults', () => {
    expect(buildSearchHref(emptySearchState())).toBe('/student-dashboard/search')
    expect(buildSearchHref({ ...emptySearchState(), q: 'dal roti' })).toBe('/student-dashboard/search?q=dal+roti')
  })

  it('round-trips a full search', () => {
    const state = parseSearchParams({ q: 'thali', food: 'veg', rating: '4', zone: 'Lalpur', sort: 'reviews', lat: '23.3701', lng: '85.3302', km: '3', page: '2' })
    const again = parseSearchParams(Object.fromEntries(new URL('https://x.test' + buildSearchHref(state)).searchParams))
    expect(again).toEqual({ ...state, near: { lat: 23.37, lng: 85.33, radiusKm: 3 } })
  })

  it('does not write the default sort or radius', () => {
    const href = buildSearchHref({ ...emptySearchState(), near: { lat: 23.3, lng: 85.3, radiusKm: 5 }, sort: 'distance' })
    expect(href).toBe('/student-dashboard/search?lat=23.300&lng=85.300')
  })
})

describe('withChange and counts', () => {
  it('goes back to page one when something changes', () => {
    const next = withChange({ ...emptySearchState(), page: 4 }, { food: 'veg' })
    expect(next.page).toBe(1)
    expect(next.food).toBe('veg')
  })

  it('counts chosen filters but not text or sort', () => {
    expect(activeFilterCount({ ...emptySearchState(), q: 'x', sort: 'name' })).toBe(0)
    expect(activeFilterCount({ ...emptySearchState(), food: 'veg', zone: 'Lalpur' })).toBe(2)
  })
})

describe('toRpcArgs', () => {
  it('sends only what was chosen', () => {
    expect(toRpcArgs(emptySearchState())).toEqual({ p_sort: 'relevance', p_limit: SEARCH_PAGE_SIZE, p_offset: 0 })
  })

  it('maps filters and the page offset', () => {
    const args = toRpcArgs({ ...emptySearchState(), q: 'paneer', food: 'veg', minRating: 4, zone: 'Lalpur', near: { lat: 1, lng: 2, radiusKm: 3 }, page: 3, sort: 'distance' })
    expect(args).toEqual({
      p_sort: 'distance',
      p_limit: 20,
      p_offset: 40,
      p_query: 'paneer',
      p_food: 'veg',
      p_min_rating: 4,
      p_zone: 'Lalpur',
      p_lat: 1,
      p_lng: 2,
      p_radius_km: 3,
    })
  })
})

describe('cleanQuery', () => {
  it('handles missing values', () => {
    expect(cleanQuery(undefined)).toBe('')
    expect(cleanQuery(null)).toBe('')
  })
})
