/**
 * Finds approximate map pins for the Ranchi directory listings that have none yet.
 *
 * Run this on your own computer (the cloud environment cannot reach OpenStreetMap's geocoder):
 *
 *   npx --yes tsx scripts/geocode-directory.ts
 *
 * It needs only the two public variables already in `.env.local`
 * (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). No secret key is used and
 * nothing is written to the database: the script produces two files in the folder you run it from.
 *   - geocode-pins.sql     SQL to run in the Supabase SQL editor (or send to Claude to apply)
 *   - geocode-report.csv   which search text matched each listing, so you can spot odd results
 *
 * OpenStreetMap's usage policy allows about one request per second with an identifying
 * User-Agent, so 130 listings take a few minutes. Pins are stored as "approximate".
 */
import { existsSync, writeFileSync } from 'node:fs'
import { buildGeocodeQueries, buildPinUpdateSql, pickRanchiHit, RANCHI_BOUNDS } from '../lib/directory/geocode'
import type { GeocodedPin, ListingForGeocoding } from '../lib/directory/geocode'

const USER_AGENT = 'hostel-mess-platform-directory-geocoder/1.0 (one-off import)'
const DELAY_MS = 1100

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function loadEnvFile(): void {
  if (existsSync('.env.local') && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile('.env.local')
  }
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error('Missing ' + name + ' (add it to .env.local).')
  return value
}

async function rest(base: string, key: string, path: string): Promise<unknown> {
  const response = await fetch(base + '/rest/v1/' + path, { headers: { apikey: key, Authorization: 'Bearer ' + key } })
  if (!response.ok) throw new Error('Supabase ' + path + ' failed: HTTP ' + response.status)
  return response.json()
}

function asRecords(payload: unknown): Record<string, unknown>[] {
  return Array.isArray(payload) ? payload.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null) : []
}

async function search(query: string): Promise<unknown> {
  const { south, north, west, east } = RANCHI_BOUNDS
  const params = new URLSearchParams({
    format: 'json',
    limit: '3',
    countrycodes: 'in',
    viewbox: [west, north, east, south].join(','),
    bounded: '1',
    q: query,
  })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch('https://nominatim.openstreetmap.org/search?' + params.toString(), {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
    })
    if (response.ok) return response.json()
    if (response.status !== 429 && response.status !== 503) throw new Error('Nominatim HTTP ' + response.status)
    await sleep(5000)
  }
  throw new Error('Nominatim kept refusing (rate limit). Wait a few minutes and run the script again.')
}

function csvCell(value: string): string {
  return '"' + value.replace(/"/g, '""') + '"'
}

async function main(): Promise<void> {
  loadEnvFile()
  const base = requireEnv('NEXT_PUBLIC_SUPABASE_URL').replace(/\/$/, '')
  const key = requireEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')

  const listings = asRecords(
    await rest(base, key, 'directory_listings?select=id,source_number,name,area,address&is_published=eq.true&order=source_number')
  )
  // Signed-out visitors may not read messes.admin_managed or messes.directory_listing_id (column grants),
  // so imported messes are recognised by what they may read: no owner and no pin yet, matched by name.
  // A listing whose name is shared with a pinned mess is looked up too; the SQL below still fills only
  // messes that have no pin, so nothing is overwritten.
  const unpinnedNames = new Set(
    asRecords(await rest(base, key, 'messes?select=name&owner_id=is.null&latitude=is.null&limit=1000')).map((row) =>
      String(row.name ?? '').trim().toLowerCase()
    )
  )

  const todo: ListingForGeocoding[] = listings
    .filter((row) => unpinnedNames.has(String(row.name ?? '').trim().toLowerCase()))
    .map((row) => ({
      sourceNumber: Number(row.source_number),
      name: String(row.name ?? ''),
      area: typeof row.area === 'string' ? row.area : null,
      address: typeof row.address === 'string' ? row.address : null,
    }))

  console.log(todo.length + ' listings need a pin. About ' + Math.ceil((todo.length * 2 * DELAY_MS) / 60000) + ' minutes at most.')

  const pins: GeocodedPin[] = []
  const report: string[] = ['source_number,name,status,query_index,query']
  for (const listing of todo) {
    const queries = buildGeocodeQueries(listing)
    let found = false
    for (let index = 0; index < queries.length && !found; index += 1) {
      const hit = pickRanchiHit(await search(queries[index]))
      await sleep(DELAY_MS)
      if (hit) {
        pins.push({ sourceNumber: listing.sourceNumber, latitude: hit.latitude, longitude: hit.longitude, queryIndex: index })
        report.push([String(listing.sourceNumber), csvCell(listing.name), 'found', String(index), csvCell(queries[index])].join(','))
        found = true
      }
    }
    if (!found) report.push([String(listing.sourceNumber), csvCell(listing.name), 'NOT FOUND', '', ''].join(','))
    console.log('#' + listing.sourceNumber + ' ' + (found ? 'ok' : 'not found'))
  }

  writeFileSync('geocode-pins.sql', buildPinUpdateSql(pins))
  writeFileSync('geocode-report.csv', report.join('\n') + '\n')
  console.log('Done: ' + pins.length + ' of ' + todo.length + ' pinned. Files: geocode-pins.sql, geocode-report.csv')
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
