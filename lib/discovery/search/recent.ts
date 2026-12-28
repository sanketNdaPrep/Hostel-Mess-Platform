export const RECENT_SEARCHES_KEY = 'hostelmess.recent-searches.v1'
export const MAX_RECENT_SEARCHES = 6

/** Reads what was saved in the browser. Anything that is not a list of short texts is ignored. */
export function parseRecentSearches(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const result: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const text = item.replace(/\s+/g, ' ').trim()
    if (text.length === 0 || text.length > 100) continue
    if (!result.some((existing) => existing.toLowerCase() === text.toLowerCase())) result.push(text)
    if (result.length >= MAX_RECENT_SEARCHES) break
  }
  return result
}

/** Newest first, no repeats (ignoring capital letters), at most six. */
export function addRecentSearch(list: readonly string[], query: string): string[] {
  const text = query.replace(/\s+/g, ' ').trim()
  if (text.length === 0 || text.length > 100) return [...list]
  return [text, ...list.filter((item) => item.toLowerCase() !== text.toLowerCase())].slice(0, MAX_RECENT_SEARCHES)
}

export function removeRecentSearch(list: readonly string[], query: string): string[] {
  return list.filter((item) => item.toLowerCase() !== query.toLowerCase())
}
