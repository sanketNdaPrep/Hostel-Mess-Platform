import type { FoodType } from '@/lib/discovery/types'

export function formatInr(priceMinor: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(priceMinor / 100)
}

export function formatDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)))
}

export function foodLabel(foodType: FoodType): string {
  if (foodType === 'veg') return 'Vegetarian'
  if (foodType === 'non_veg') return 'Non-vegetarian'
  if (foodType === 'both') return 'Veg & non-veg'
  return 'Diet not listed'
}

export function foodBadgeVariant(foodType: FoodType): 'success' | 'danger' | 'muted' {
  if (foodType === 'veg') return 'success'
  if (foodType === 'non_veg') return 'danger'
  return 'muted'
}

/** "13:05:00" or "13:05" as "1:05 pm". Returns null for anything that is not a time. */
export function formatClockTime(value: string | null): string | null {
  if (!value) return null
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  const suffix = hours >= 12 ? 'pm' : 'am'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return hour12 + ':' + String(minutes).padStart(2, '0') + ' ' + suffix
}

/** First letter (or digit) of a mess name for the picture-less header tile; '?' when the name has none. */
const INITIAL_PATTERN = new RegExp('[\\p{L}\\p{N}]', 'u')

export function messInitial(name: string): string {
  const match = name.trim().match(INITIAL_PATTERN)
  return match ? match[0].toUpperCase() : '?'
}
