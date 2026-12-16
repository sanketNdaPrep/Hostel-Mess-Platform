// Owner-facing listing checklist. The database decides what is missing
// (get_mess_listing_gaps); this file only validates and words the answer.

export const LISTING_GAP_KEYS = [
  'address',
  'location',
  'phone',
  'upi_id',
  'qr_code',
  'plan',
  'meal_settings',
] as const

export type ListingGap = (typeof LISTING_GAP_KEYS)[number]

export const LISTING_GAP_LABELS: Record<ListingGap, string> = {
  address: 'Street address, city and state',
  location: 'Map pin (latitude and longitude)',
  phone: 'Contact phone number',
  upi_id: 'UPI ID',
  qr_code: 'Payment QR code',
  plan: 'At least one active plan',
  meal_settings: 'At least one meal you serve (with cutoff time)',
}

function isListingGap(value: unknown): value is ListingGap {
  return typeof value === 'string' && (LISTING_GAP_KEYS as readonly string[]).includes(value)
}

/** Narrows the RPC result. Unknown keys are dropped; anything that is not an array means "unknown". */
export function parseListingGaps(value: unknown): ListingGap[] | null {
  if (!Array.isArray(value)) return null
  return value.filter(isListingGap)
}

export type ListingState = 'live' | 'setup_needed' | 'hidden_low_ratings' | 'banned' | 'unknown'

export function getListingState(status: string | null, gaps: ListingGap[] | null): ListingState {
  if (status === 'approved') return 'live'
  if (status === 'suspended') return 'hidden_low_ratings'
  if (status === 'banned') return 'banned'
  if (status === 'pending') return gaps === null ? 'unknown' : 'setup_needed'
  return 'unknown'
}

export const LISTING_STATE_COPY: Record<ListingState, { badge: string; title: string; body: string }> = {
  live: {
    badge: 'Live',
    title: 'Your mess is live',
    body: 'Students can find it, see your plans and subscribe.',
  },
  setup_needed: {
    badge: 'Setup needed',
    title: 'Finish setup to go live',
    body: 'Your mess goes live automatically the moment every item below is done.',
  },
  hidden_low_ratings: {
    badge: 'Hidden',
    title: 'Hidden because of low ratings',
    body: 'Your average rating dropped below 2.5 after 10 or more reviews. Current students keep their service. You return automatically when your average recovers to 3.0 or better.',
  },
  banned: {
    badge: 'Banned',
    title: 'This listing was removed',
    body: 'An administrator removed this listing. Contact support if you think this is a mistake.',
  },
  unknown: {
    badge: 'Checking',
    title: 'Listing status could not be checked',
    body: 'Refresh the page. If this keeps happening, try again in a few minutes.',
  },
}
