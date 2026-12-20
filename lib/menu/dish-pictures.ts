import { normalizeDishName } from '@/lib/menu/dish-name'

/** One picture from the owner's dish library. `key` is the stored `dish_key` (see `normalizeDishName`). */
export interface DishLibraryEntry {
  key: string
  url: string
}

export interface MenuDish {
  /** The name exactly as the owner wrote it on the menu. */
  name: string
  /** The owner's picture for this dish, or null when they did not upload one (text only is fine). */
  pictureUrl: string | null
}

/**
 * Pairs each menu line with the owner's picture of the same dish.
 * Matching is exact on the normalised name, so "Chole Bhature", "chole-bhature" and
 * "CHOLE  BHATURE" share one picture, but "Chole" and "Chole Bhature" do not: a wrong
 * picture on a student's screen is worse than no picture.
 */
export function matchDishPictures(items: readonly string[], library: readonly DishLibraryEntry[]): MenuDish[] {
  const urlByKey = new Map<string, string>()
  for (const entry of library) {
    // Normalise again so a key written by an older version of the helper still matches.
    const key = normalizeDishName(entry.key)
    if (key && !urlByKey.has(key)) urlByKey.set(key, entry.url)
  }
  return items.map((name) => ({ name, pictureUrl: urlByKey.get(normalizeDishName(name)) ?? null }))
}
