// Public trust label for a mess, derived only from the aggregate rating helpers.
// Keep the thresholds in step with the database rules in
// supabase/migrations/20261216054056_auto_approval_and_rating_trust.sql.

export type MessTrust = 'new' | 'rated' | 'verified'

export const VERIFIED_MIN_REVIEWS = 10
export const VERIFIED_MIN_AVERAGE = 4.0

export type MessTrustInput = {
  reviewCount: number
  averageRating: number | null
}

export function getMessTrust({ reviewCount, averageRating }: MessTrustInput): MessTrust {
  if (!Number.isFinite(reviewCount) || reviewCount <= 0) return 'new'
  if (
    reviewCount >= VERIFIED_MIN_REVIEWS &&
    averageRating !== null &&
    Number.isFinite(averageRating) &&
    averageRating >= VERIFIED_MIN_AVERAGE
  ) {
    return 'verified'
  }
  return 'rated'
}
