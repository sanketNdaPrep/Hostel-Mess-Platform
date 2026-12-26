/**
 * Pure helpers for turning the written addresses of the Ranchi directory into map pins.
 * Used by `scripts/geocode-directory.ts`, which runs on a person's own computer (OpenStreetMap's
 * geocoder is not reachable from the build/cloud environment). Nothing here touches the network.
 */

export interface ListingForGeocoding {
  sourceNumber: number
  name: string
  area: string | null
  address: string | null
}

export interface GeocodedPin {
  sourceNumber: number
  latitude: number
  longitude: number
  /** Which query of the ladder matched (0 = the most specific one). Kept for the review report. */
  queryIndex: number
}

/** Rough bounding box around Ranchi city and its outskirts. A result outside it is never trusted. */
export const RANCHI_BOUNDS = { south: 23.15, north: 23.55, west: 85.1, east: 85.55 } as const

const PLUS_CODE_PREFIX = /^\s*[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,3}\s*,?\s*/i
const NOISE_SEGMENT = /\b(near|opp\.?|opposite|beside|behind|next to)\b|^\s*(house|h\.?)\s*no\b|^\s*(shop|plot|block)\b/i
const SOURCE_TAG = /\/5|votes|ratings|zomato|justdial|google/i

export function isInsideRanchi(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= RANCHI_BOUNDS.south &&
    latitude <= RANCHI_BOUNDS.north &&
    longitude >= RANCHI_BOUNDS.west &&
    longitude <= RANCHI_BOUNDS.east
  )
}

export function stripPlusCode(address: string): string {
  return address.replace(PLUS_CODE_PREFIX, '').trim()
}

/** The locality part of the "area" column, without rating text such as "Zomato: 3.9/5 · 838 votes". */
export function cleanArea(area: string | null): string {
  if (!area) return ''
  return area
    .split(' · ')
    .map((part) => part.trim())
    .filter((part) => part && !SOURCE_TAG.test(part))
    .join(', ')
    .replace(/\s*\([^)]*\)/g, '')
    .trim()
}

function addressSegments(address: string): string[] {
  return stripPlusCode(address)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

/**
 * Search texts for one listing, most specific first, without duplicates:
 * 1. the address without the plus code and without "near/opposite/house no." fragments,
 * 2. name + locality,
 * 3. the last address parts before "Ranchi" (locality level),
 * 4. the locality alone.
 * Every text ends with "Ranchi, Jharkhand" so the search stays in the city.
 */
export function buildGeocodeQueries(listing: Pick<ListingForGeocoding, 'name' | 'area' | 'address'>): string[] {
  const queries: string[] = []
  const city = 'Ranchi, Jharkhand'
  const segments = listing.address ? addressSegments(listing.address) : []
  const beforeCity = segments.filter((segment) => !/^(ranchi|jharkhand)\b/i.test(segment) && !/^\d{6}$/.test(segment))
  const withoutNoise = beforeCity.filter((segment) => !NOISE_SEGMENT.test(segment) && !/\b\d{6}\b/.test(segment))
  const area = cleanArea(listing.area)

  if (withoutNoise.length > 0) queries.push(withoutNoise.join(', ') + ', ' + city)
  if (area) queries.push(listing.name.trim() + ', ' + area + ', ' + city)
  if (withoutNoise.length > 1) queries.push(withoutNoise.slice(-2).join(', ') + ', ' + city)
  if (area) queries.push(area + ', ' + city)

  const unique: string[] = []
  for (const query of queries) {
    if (!unique.includes(query)) unique.push(query)
  }
  return unique
}

export interface NominatimHit {
  lat: string
  lon: string
}

/** First hit of a Nominatim `format=json` answer that has valid numbers inside Ranchi, else null. */
export function pickRanchiHit(payload: unknown): { latitude: number; longitude: number } | null {
  if (!Array.isArray(payload)) return null
  for (const item of payload as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const record = item as Record<string, unknown>
    const latitude = Number(record.lat)
    const longitude = Number(record.lon)
    if (typeof record.lat === 'string' && typeof record.lon === 'string' && isInsideRanchi(latitude, longitude)) {
      return { latitude, longitude }
    }
  }
  return null
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/**
 * SQL that stores the pins as `approximate`. Only touches admin-managed messes that have no
 * coordinates yet, so it can never overwrite an exact plus-code pin or an owner's pin.
 * Numbers are validated and printed by this function, so no text from the web reaches the SQL.
 */
export function buildPinUpdateSql(pins: readonly GeocodedPin[]): string {
  const valid = pins.filter(
    (pin) => Number.isInteger(pin.sourceNumber) && pin.sourceNumber > 0 && isInsideRanchi(pin.latitude, pin.longitude)
  )
  if (valid.length === 0) return '-- No pins to store.\n'
  const rows = valid
    .map((pin) => '  (' + pin.sourceNumber + ', ' + round6(pin.latitude) + ', ' + round6(pin.longitude) + ')')
    .join(',\n')
  return (
    '-- Approximate map pins geocoded from the written addresses (OpenStreetMap Nominatim).\n' +
    'with pins(source_number, lat, lng) as (values\n' +
    rows +
    '\n)\n' +
    "update public.messes m\n   set latitude = p.lat, longitude = p.lng, location_precision = 'approximate'\n" +
    '  from public.directory_listings d, pins p\n' +
    ' where m.directory_listing_id = d.id and d.source_number = p.source_number\n' +
    '   and m.admin_managed and m.latitude is null and m.longitude is null;\n'
  )
}
