import { describe, expect, it } from 'vitest'
import { describeMealTypes, pricePerMealMinor } from '@/lib/discovery/plan-pricing'

describe('pricePerMealMinor', () => {
  it('divides the plan price by the meals it includes', () => {
    expect(pricePerMealMinor(300000, 60)).toBe(5000) // Rs 3000 for 60 meals = Rs 50
  })

  it('rounds to the nearest paisa', () => {
    expect(pricePerMealMinor(100000, 30)).toBe(3333)
    expect(pricePerMealMinor(100000, 7)).toBe(14286)
  })

  it('is null when it cannot be worked out honestly', () => {
    expect(pricePerMealMinor(100000, 0)).toBeNull()
    expect(pricePerMealMinor(100000, -3)).toBeNull()
    expect(pricePerMealMinor(100000, 2.5)).toBeNull()
    expect(pricePerMealMinor(-1, 10)).toBeNull()
    expect(pricePerMealMinor(Number.NaN, 10)).toBeNull()
  })

  it('allows a free plan', () => {
    expect(pricePerMealMinor(0, 10)).toBe(0)
  })
})

describe('describeMealTypes', () => {
  it('lists meals in day order whatever order they are stored in', () => {
    expect(describeMealTypes(['dinner', 'breakfast'])).toBe('Breakfast + Dinner')
    expect(describeMealTypes(['lunch'])).toBe('Lunch')
  })

  it('ignores unknown words and handles an empty list', () => {
    expect(describeMealTypes(['snack'])).toBe('Meals not listed')
    expect(describeMealTypes([])).toBe('Meals not listed')
  })
})
