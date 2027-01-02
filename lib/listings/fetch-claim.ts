import { isRequestKind, isRequestStatus, type RequestKind, type RequestStatus } from '@/lib/listings/listing-requests'
import type { createClient } from '@/utils/supabase/server'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

export type MyListingRequest = {
  id: string
  kind: RequestKind
  status: RequestStatus
  messId: string
  /** Null when the listing is no longer visible (for example after an approved removal). */
  messName: string | null
  decisionNote: string | null
  createdAt: string
}

export type MyRequestsOutcome = { requests: MyListingRequest[]; error: boolean }

/** The person's own requests, newest first, read with their own session (row-level security shows nobody else's). */
export async function fetchMyListingRequests(supabase: ServerSupabaseClient): Promise<MyRequestsOutcome> {
  const { data, error } = await supabase
    .from('listing_requests')
    .select('id, kind, status, mess_id, decision_note, created_at')
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) return { requests: [], error: true }

  const rows = data ?? []
  const ids = Array.from(new Set(rows.map((row) => row.mess_id)))
  const names = new Map<string, string>()
  if (ids.length > 0) {
    // A failed name read only leaves the name out; the request itself is still shown.
    const messes = await supabase.from('messes').select('id, name').in('id', ids)
    for (const mess of messes.data ?? []) names.set(mess.id, mess.name)
  }

  const requests: MyListingRequest[] = []
  for (const row of rows) {
    if (!isRequestKind(row.kind) || !isRequestStatus(row.status)) continue
    requests.push({
      id: row.id,
      kind: row.kind,
      status: row.status,
      messId: row.mess_id,
      messName: names.get(row.mess_id) ?? null,
      decisionNote: row.decision_note,
      createdAt: row.created_at,
    })
  }
  return { requests, error: false }
}
