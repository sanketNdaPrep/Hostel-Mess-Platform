import { describe, expect, it } from 'vitest'
import {
  formatDistance,
  groupSuggestions,
  mapSearchRow,
  mapSuggestionRows,
  pageRange,
  totalFromRows,
  type SearchRow,
} from '@/lib/discovery/search/results'

const baseRow: SearchRow = {
  mess_id: 'm1',
  name: 'Binita Bhojnalaya',
  area_label: ' Lalpur ',
  zone: 'Central Ranchi',
  food_type: 'veg',
  diet_inferred: true,
  cover_image_url: null,
  listed_rating: 4.5,
  listed_review_count: 1200,
  location_precision: 'approximate',
  admin_managed: true,
  starting_price_minor: null,
  distance_km: 2.34,
  matched_dishes: ['veg thali', ' '],
  total_count: 141,
}

describe('mapSearchRow', () => {
  it('cleans and narrows a row', () => {
    const result = mapSearchRow(baseRow)
    expect(result).toMatchObject({
      id: 'm1',
      areaLabel: 'Lalpur',
      foodType: 'veg',
      dietInferred: true,
      distanceApproximate: true,
      adminManaged: true,
      distanceKm: 2.34,
      matchedDishes: ['veg thali'],
    })
    expect(result.googleRating).toEqual({ score: '4.5', reviews: '1,200 reviews' })
  })

  it('treats unknown values as missing', () => {
    const result = mapSearchRow({ ...baseRow, food_type: 'vegan', listed_rating: null, matched_dishes: null, area_label: '  ', location_precision: 'exact' })
    expect(result.foodType).toBeNull()
    expect(result.googleRating).toBeNull()
    expect(result.matchedDishes).toEqual([])
    expect(result.areaLabel).toBeNull()
    expect(result.distanceApproximate).toBe(false)
  })
})

describe('totals and pages', () => {
  it('reads the total from the first row', () => {
    expect(totalFromRows([baseRow])).toBe(141)
    expect(totalFromRows([])).toBe(0)
  })

  it('describes the visible range', () => {
    expect(pageRange(1, 20, 141)).toEqual({ from: 1, to: 20, pages: 8 })
    expect(pageRange(8, 20, 141)).toEqual({ from: 141, to: 141, pages: 8 })
    expect(pageRange(1, 20, 0)).toEqual({ from: 0, to: 0, pages: 0 })
  })
})

describe('formatDistance', () => {
  it('uses metres under a kilometre and says "about" for address pins', () => {
    expect(formatDistance(0.46, false)).toBe('500 m')
    expect(formatDistance(0.02, false)).toBe('100 m')
    expect(formatDistance(2.34, false)).toBe('2.3 km')
    expect(formatDistance(2.34, true)).toBe('about 2.3 km')
  })
})

describe('suggestions', () => {
  it('drops unknown kinds, blanks and mess rows without an id', () => {
    const items = mapSuggestionRows([
      { kind: 'mess', label: 'Binita', sub: 'Lalpur', mess_id: 'm1' },
      { kind: 'mess', label: 'No id', sub: null, mess_id: null },
      { kind: 'dish', label: 'Chicken Thali', sub: '12 places', mess_id: null },
      { kind: 'area', label: ' ', sub: null, mess_id: null },
      { kind: 'other', label: 'x', sub: null, mess_id: null },
    ])
    expect(items.map((item) => item.label)).toEqual(['Binita', 'Chicken Thali'])
  })

  it('groups in a fixed order and skips empty groups', () => {
    const groups = groupSuggestions([
      { kind: 'area', label: 'Lalpur', sub: null, messId: null },
      { kind: 'mess', label: 'Binita', sub: null, messId: 'm1' },
    ])
    expect(groups.map((group) => group.kind)).toEqual(['mess', 'area'])
  })
})
