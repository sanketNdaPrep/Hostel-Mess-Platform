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
