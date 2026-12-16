import { unstable_cache } from 'next/cache'
import { createPublicClient } from '@/utils/supabase/public'

// Tag used to refresh public listing data on demand (owner edits, new plans, ...).
export const PUBLIC_LISTINGS_TAG = 'public-listings'
// Safety net for changes made inside the database (auto-approval, rating-based suspension).
export const PUBLIC_LISTINGS_REVALIDATE_SECONDS = 300

export type ApprovedMessCount = { ok: true; count: number } | { ok: false }

// Cached for every visitor. Reads only what the anon role may read (approved listing rows).
// A failed read is not cached as a number: the callers show "unavailable" instead of a wrong 0.
const readApprovedMessCount = unstable_cache(
  async (): Promise<number> => {
    const supabase = createPublicClient()
    const { count, error } = await supabase
      .from('messes')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved')
    if (error || count === null) throw new Error('approved mess count unavailable')
    return count
  },
  ['approved-mess-count'],
  { tags: [PUBLIC_LISTINGS_TAG], revalidate: PUBLIC_LISTINGS_REVALIDATE_SECONDS }
)

export async function getApprovedMessCount(): Promise<ApprovedMessCount> {
  try {
    return { ok: true, count: await readApprovedMessCount() }
  } catch {
    return { ok: false }
  }
}
