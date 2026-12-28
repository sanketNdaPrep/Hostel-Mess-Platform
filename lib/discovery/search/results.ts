import { formatListedRating, type ListedRating } from '@/lib/directory/listing-info'
import type { FoodType } from '@/lib/discovery/types'

/** One row of `search_messes`. The database types do not mark nullable columns, so they are narrowed here. */
export type SearchRow = {
  mess_id: string
  name: string
  area_label: string | null
  zone: string | null
  food_type: string | null
  diet_inferred: boolean | null
  cover_image_url: string | null
  listed_rating: number | null
  listed_review_count: number | null
  location_precision: string | null
  admin_managed: boolean | null
  starting_price_minor: number | null
  distance_km: number | null
  matched_dishes: string[] | null
  total_count: number | null
}

export type SearchResult = {
  id: string
  name: string
  areaLabel: string | null
  zone: string | null
  foodType: FoodType
  /** True when the diet was read from the listing text and was not entered by an owner. */
  dietInferred: boolean
  coverImageUrl: string | null
  googleRating: ListedRating | null
  /** Pins from an address are approximate; the distance is then shown with "about". */
  distanceApproximate: boolean
  adminManaged: boolean
  startingPriceMinor: number | null
  distanceKm: number | null
  matchedDishes: string[]
}

function toFoodType(value: string | null): FoodType {
  return value === 'veg' || value === 'non_veg' || value === 'both' ? value : null
}

function toNumber(value: number | string | null): number | null {
  if (value === null) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function mapSearchRow(row: SearchRow): SearchResult {
  return {
    id: row.mess_id,
    name: row.name,
    areaLabel: row.area_label?.trim() || null,
    zone: row.zone?.trim() || null,
    foodType: toFoodType(row.food_type),
    dietInferred: row.diet_inferred === true,
    coverImageUrl: row.cover_image_url?.trim() || null,
    googleRating: formatListedRating(row.listed_rating, row.listed_review_count),
    distanceApproximate: row.location_precision !== 'exact',
    adminManaged: row.admin_managed === true,
    startingPriceMinor: toNumber(row.starting_price_minor),
    distanceKm: toNumber(row.distance_km),
    matchedDishes: (row.matched_dishes ?? []).filter((dish) => dish.trim().length > 0),
  }
}

/** The total comes back on every row; an empty page has no rows and so no total. */
export function totalFromRows(rows: readonly SearchRow[]): number {
  const total = rows[0]?.total_count
  return typeof total === 'number' || typeof total === 'string' ? Number(total) || 0 : 0
}

export function pageRange(page: number, pageSize: number, total: number): { from: number; to: number; pages: number } {
  if (total <= 0) return { from: 0, to: 0, pages: 0 }
  const from = (page - 1) * pageSize + 1
  return { from, to: Math.min(page * pageSize, total), pages: Math.ceil(total / pageSize) }
}

export function formatDistance(distanceKm: number, approximate: boolean): string {
  const text = distanceKm < 1 ? Math.max(Math.round(distanceKm * 10) * 100, 100) + ' m' : distanceKm.toFixed(1) + ' km'
  return approximate ? 'about ' + text : text
}

export type SuggestionKind = 'mess' | 'dish' | 'area'

export type Suggestion = { kind: SuggestionKind; label: string; sub: string | null; messId: string | null }

export type SuggestionRow = { kind: string; label: string; sub: string | null; mess_id: string | null }

export function mapSuggestionRows(rows: readonly SuggestionRow[]): Suggestion[] {
  const result: Suggestion[] = []
  for (const row of rows) {
    if (row.kind !== 'mess' && row.kind !== 'dish' && row.kind !== 'area') continue
    if (!row.label.trim()) continue
    // A mess suggestion without an id could not open anything.
    if (row.kind === 'mess' && !row.mess_id) continue
    result.push({ kind: row.kind, label: row.label, sub: row.sub?.trim() || null, messId: row.mess_id })
  }
  return result
}

export const SUGGESTION_GROUP_LABELS: Record<SuggestionKind, string> = {
  mess: 'Messes and tiffin services',
  dish: 'Dishes',
  area: 'Areas',
}

export type SuggestionGroup = { kind: SuggestionKind; label: string; items: Suggestion[] }

export function groupSuggestions(items: readonly Suggestion[]): SuggestionGroup[] {
  return (['mess', 'dish', 'area'] as const)
    .map((kind) => ({ kind, label: SUGGESTION_GROUP_LABELS[kind], items: items.filter((item) => item.kind === kind) }))
    .filter((group) => group.items.length > 0)
}
