/**
 * Pure helpers for the extra details shown on directory-imported messes
 * (Google rating, phone numbers, "not verified" wording).
 */

/** When the source data was collected. Shown next to every imported rating. */
export const DIRECTORY_SNAPSHOT_LABEL = 'Dec 2026'

export interface DirectoryPhone {
  /** `+91 98765 43210` */
  display: string
  /** `+919876543210`, safe for a `tel:` link */
  tel: string
}

/**
 * Reads phone numbers out of the stored text (`+91 98765 43210 / +91 91234 56789`).
 * Only valid Indian mobile numbers are returned, so nothing else can end up in a `tel:` link.
 */
export function parseDirectoryPhones(text: string | null | undefined): DirectoryPhone[] {
  if (!text) return []
  const phones: DirectoryPhone[] = []
  for (const part of text.split('/')) {
    let digits = part.replace(/\D/g, '')
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
    if (!/^[6-9][0-9]{9}$/.test(digits)) continue
    if (phones.some((phone) => phone.tel === '+91' + digits)) continue
    phones.push({ display: '+91 ' + digits.slice(0, 5) + ' ' + digits.slice(5), tel: '+91' + digits })
  }
  return phones
}

export interface ListedRating {
  /** `4.5` */
  score: string
  /** `127 reviews`, `1 review` or null when the count is unknown */
  reviews: string | null
}

/** The Google rating as imported (0 to 5). Returns null for missing or impossible values. */
export function formatListedRating(rating: number | string | null | undefined, reviewCount: number | null | undefined): ListedRating | null {
  if (rating === null || rating === undefined || rating === '') return null
  const value = Number(rating)
  if (!Number.isFinite(value) || value <= 0 || value > 5) return null
  const count = reviewCount !== null && reviewCount !== undefined && Number.isFinite(reviewCount) && reviewCount > 0 ? Math.floor(reviewCount) : null
  return {
    score: value.toFixed(1),
    reviews: count === null ? null : count.toLocaleString('en-IN') + (count === 1 ? ' review' : ' reviews'),
  }
}

/** Text fields from the source are shown only when they say something. */
export function usefulDirectoryText(text: string | null | undefined): string | null {
  const value = text?.trim()
  if (!value) return null
  if (/^not published online/i.test(value)) return null
  return value
}
