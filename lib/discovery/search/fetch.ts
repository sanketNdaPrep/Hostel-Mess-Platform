import type { SearchResult } from '@/lib/discovery/search/results'
import { mapSearchRow, totalFromRows, type SearchRow } from '@/lib/discovery/search/results'
import { toRpcArgs, type SearchState } from '@/lib/discovery/search/params'
import type { createClient } from '@/utils/supabase/server'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

export type SearchOutcome =
  | { state: 'ok'; results: SearchResult[]; total: number; zones: string[]; warnings: string[] }
  | { state: 'error' }

/**
 * Runs one search with the student's own session. The database function checks the sign-in and
 * validates every filter; a failed search becomes an error state, a failed zone list only hides the zone filter.
 */
export async function fetchSearch(supabase: ServerSupabaseClient, state: SearchState): Promise<SearchOutcome> {
  const [searchResult, zoneResult] = await Promise.all([
    supabase.rpc('search_messes', toRpcArgs(state)),
    supabase.from('mess_search_index').select('zone').not('zone', 'is', null),
  ])

  if (searchResult.error) return { state: 'error' }

  const rows: SearchRow[] = searchResult.data
  const warnings: string[] = []
  let zones: string[] = []
  if (zoneResult.error) {
    warnings.push('areas filter')
  } else {
    const names = new Set<string>()
    for (const row of zoneResult.data) {
      const zone = row.zone?.trim()
      if (zone) names.add(zone)
    }
    zones = Array.from(names).sort((a, b) => a.localeCompare(b, 'en-IN'))
  }

  return { state: 'ok', results: rows.map(mapSearchRow), total: totalFromRows(rows), zones, warnings }
}
