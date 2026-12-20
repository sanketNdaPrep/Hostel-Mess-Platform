/**
 * Price of one meal in a plan, in minor units (paise), rounded to the nearest paisa.
 * Returns null when the plan has no meals, a negative or non-integer meal count, or a bad price,
 * so the screen shows nothing rather than a made-up number.
 */
export function pricePerMealMinor(priceMinor: number, entitledMeals: number): number | null {
  if (!Number.isInteger(entitledMeals) || entitledMeals <= 0) return null
  if (!Number.isFinite(priceMinor) || priceMinor < 0) return null
  return Math.round(priceMinor / entitledMeals)
}

/** "Per day" meal type words for display: ['lunch', 'dinner'] becomes "Lunch + Dinner". */
export function describeMealTypes(mealTypes: readonly string[]): string {
  const order = ['breakfast', 'lunch', 'dinner']
  const known = order.filter((meal) => mealTypes.includes(meal))
  if (known.length === 0) return 'Meals not listed'
  return known.map((meal) => meal.charAt(0).toUpperCase() + meal.slice(1)).join(' + ')
}
