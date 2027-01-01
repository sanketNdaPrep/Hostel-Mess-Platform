/**
 * Pure rules for the optional "profile details" (phone, bio, hostel, city, area, food preference).
 * They mirror the database constraints on `public.profile_details`; keep the two in step.
 * A blank box means "not set" and is saved as null.
 */

export const FOOD_PREFERENCES = ['veg', 'non_veg', 'eggetarian', 'no_preference'] as const
export type FoodPreference = (typeof FOOD_PREFERENCES)[number]

export const FOOD_PREFERENCE_LABELS: Record<FoodPreference, string> = {
  veg: 'Vegetarian',
  non_veg: 'Non-vegetarian',
  eggetarian: 'Vegetarian with eggs',
  no_preference: 'No preference',
}

export const DETAIL_LIMITS = {
  bio: { min: 1, max: 300 },
  hostelName: { min: 2, max: 100 },
  city: { min: 2, max: 60 },
  area: { min: 2, max: 80 },
} as const

export interface ProfileDetails {
  phone: string | null
  bio: string | null
  hostelName: string | null
  city: string | null
  area: string | null
  foodPreference: FoodPreference | null
}

export const EMPTY_PROFILE_DETAILS: ProfileDetails = {
  phone: null,
  bio: null,
  hostelName: null,
  city: null,
  area: null,
  foodPreference: null,
}

export type DetailsField = 'phone' | 'bio' | 'hostel_name' | 'city' | 'area' | 'food_preference'

export type ParsedDetails =
  | { ok: true; values: ProfileDetails }
  | { ok: false; field: DetailsField; message: string }

export function isFoodPreference(value: string): value is FoodPreference {
  return (FOOD_PREFERENCES as readonly string[]).includes(value)
}

/** Collapses runs of spaces and tabs, and trims. Line breaks are kept out of single-line boxes. */
function cleanLine(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim()
}

/** The bio may have line breaks; runs of spaces collapse and three or more blank lines become one. */
function cleanParagraph(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Turns what a person typed into the stored phone form: digits with an optional leading plus.
 * Spaces, dashes, dots and brackets are ignored. Returns null when it is not a usable number.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim()
  const hasPlus = trimmed.startsWith('+')
  const digits = trimmed.replace(/[\s\-().]/g, '').replace(/^\+/, '')
  if (!/^[0-9]+$/.test(digits)) return null
  if (digits.length < 10 || digits.length > 15) return null
  return (hasPlus ? '+' : '') + digits
}

/** Shows a stored phone number in a readable way, e.g. "+91 98765 43210" or "98765 43210". */
export function formatPhone(phone: string): string {
  if (/^\+91[0-9]{10}$/.test(phone)) return '+91 ' + phone.slice(3, 8) + ' ' + phone.slice(8)
  if (/^[0-9]{10}$/.test(phone)) return phone.slice(0, 5) + ' ' + phone.slice(5)
  return phone
}

function lengthProblem(value: string, min: number, max: number): string | null {
  const length = Array.from(value).length
  if (length < min) return 'at least ' + min + ' characters'
  if (length > max) return 'at most ' + max + ' characters'
  return null
}

/**
 * Checks the form answers (plain strings from a form) and returns the values to store, or the first
 * problem with the box it belongs to. Every box is optional.
 */
export function parseProfileDetails(input: Record<string, string>): ParsedDetails {
  const get = (key: string): string => input[key] ?? ''

  const phoneRaw = get('phone').trim()
  let phone: string | null = null
  if (phoneRaw) {
    phone = normalizePhone(phoneRaw)
    if (!phone) return { ok: false, field: 'phone', message: 'Enter a phone number with 10 to 15 digits, for example 98765 43210.' }
  }

  const bioClean = cleanParagraph(get('bio'))
  let bio: string | null = null
  if (bioClean) {
    const problem = lengthProblem(bioClean, DETAIL_LIMITS.bio.min, DETAIL_LIMITS.bio.max)
    if (problem) return { ok: false, field: 'bio', message: 'Your bio must be ' + problem + '.' }
    bio = bioClean
  }

  const single = (key: 'hostel_name' | 'city' | 'area', label: string, limits: { min: number; max: number }): ParsedDetails | string | null => {
    const value = cleanLine(get(key))
    if (!value) return null
    const problem = lengthProblem(value, limits.min, limits.max)
    if (problem) return { ok: false, field: key, message: label + ' must be ' + problem + '.' }
    return value
  }

  const hostel = single('hostel_name', 'The hostel or college name', DETAIL_LIMITS.hostelName)
  if (typeof hostel === 'object' && hostel !== null) return hostel
  const city = single('city', 'The city', DETAIL_LIMITS.city)
  if (typeof city === 'object' && city !== null) return city
  const area = single('area', 'The area', DETAIL_LIMITS.area)
  if (typeof area === 'object' && area !== null) return area

  const foodRaw = get('food_preference').trim()
  let foodPreference: FoodPreference | null = null
  if (foodRaw) {
    if (!isFoodPreference(foodRaw)) return { ok: false, field: 'food_preference', message: 'Choose one of the food preferences shown.' }
    foodPreference = foodRaw
  }

  return {
    ok: true,
    values: {
      phone,
      bio,
      hostelName: typeof hostel === 'string' ? hostel : null,
      city: typeof city === 'string' ? city : null,
      area: typeof area === 'string' ? area : null,
      foodPreference,
    },
  }
}

/** How many of the boxes are filled, for a "profile completeness" hint. */
export function detailsCompleteness(details: ProfileDetails): { filled: number; total: number } {
  const values = [details.phone, details.bio, details.hostelName, details.city, details.area, details.foodPreference]
  return { filled: values.filter((value) => value !== null).length, total: values.length }
}

export const FULL_NAME_LIMITS = { min: 2, max: 100 } as const

export type ParsedName = { ok: true; value: string } | { ok: false; message: string }

/** The display name on the account: spaces collapsed, 2 to 100 characters. Mirrors the signup rule. */
export function parseFullName(raw: string): ParsedName {
  const value = cleanLine(raw)
  const length = Array.from(value).length
  if (length < FULL_NAME_LIMITS.min) return { ok: false, message: 'Enter your name (at least 2 characters).' }
  if (length > FULL_NAME_LIMITS.max) return { ok: false, message: 'Your name must be at most 100 characters.' }
  return { ok: true, value }
}
