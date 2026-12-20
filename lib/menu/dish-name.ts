// Dish names: one place that decides when two spellings mean the same dish.
// The owner's dish library is matched to menu lines through `normalizeDishName`, so the same
// function must be used when saving a picture and when showing a menu (never re-implement it).

export const MAX_DISH_NAME_LENGTH = 80
export const MAX_MENU_ITEMS = 25

// Built from a string: the project's TypeScript target predates the `u` flag on regex literals, but every
// supported browser and Node version runs it.
const NOT_PART_OF_A_NAME = new RegExp('[^\\p{L}\\p{N}\\p{M}]+', 'gu')

/**
 * The comparison key for a dish name.
 * "Chole  Bhature!", "chole-bhature" and "CHOLE BHATURE" all become "chole bhature".
 * Letters, digits and combining marks (so Hindi vowel signs survive) are kept; everything
 * else (spaces, punctuation, symbols, emoji) collapses into a single space.
 */
export function normalizeDishName(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(NOT_PART_OF_A_NAME, ' ')
    .trim()
}

/** The name as it is shown to students: trimmed, with runs of whitespace collapsed. */
export function cleanDishName(name: string): string {
  return name.replace(/\s+/g, ' ').trim()
}

export type ParsedMenuItems = { items: string[]; error: string | null }

/**
 * Turns what an owner typed (one dish per line, commas also split) into menu items.
 * Empty lines and names with no letters or digits are dropped, and a dish listed twice
 * under different spellings is kept once (the first spelling wins).
 */
export function parseMenuItems(text: string): ParsedMenuItems {
  const seen = new Set<string>()
  const items: string[] = []
  for (const part of text.split(/[\n\r,]+/)) {
    const name = cleanDishName(part)
    if (!name) continue
    const key = normalizeDishName(name)
    if (!key || seen.has(key)) continue
    if (name.length > MAX_DISH_NAME_LENGTH) {
      return { items: [], error: `"${name.slice(0, 20)}…" is too long. Keep each dish name under ${MAX_DISH_NAME_LENGTH} characters.` }
    }
    seen.add(key)
    items.push(name)
  }
  if (items.length > MAX_MENU_ITEMS) {
    return { items: [], error: `A meal can list at most ${MAX_MENU_ITEMS} dishes.` }
  }
  return { items, error: null }
}
