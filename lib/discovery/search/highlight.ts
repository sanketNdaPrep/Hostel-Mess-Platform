export type TextSegment = { text: string; match: boolean }

/** Words the database ignores as well, so they are never highlighted. */
const IGNORED_WORDS = new Set(['ka', 'ki', 'ke', 'ko', 'me', 'se', 'and', 'the', 'in', 'near', 'for', 'of', 'a', 'an', 'to', 'at', 'on', 'best', 'good'])

/** Lower case and drop accents so "Café" and "cafe" match. */
export function foldText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function searchTokens(query: string): string[] {
  return foldText(query)
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((token) => token.length > 0 && !IGNORED_WORDS.has(token))
}

/**
 * Splits text so the start of every word that begins with a typed word can be shown in bold.
 * Only the typed letters are marked ("chi" in "chicken"), like the suggestions in Zomato.
 */
export function highlightSegments(text: string, query: string): TextSegment[] {
  const tokens = searchTokens(query)
  if (!text) return []
  if (tokens.length === 0) return [{ text, match: false }]

  const segments: TextSegment[] = []
  const push = (value: string, match: boolean) => {
    if (!value) return
    const last = segments[segments.length - 1]
    if (last && last.match === match) last.text += value
    else segments.push({ text: value, match })
  }

  const wordPattern = /[^\s,.;:()\-/&·|]+/g
  let cursor = 0
  let found: RegExpExecArray | null
  while ((found = wordPattern.exec(text)) !== null) {
    const word = found[0]
    const start = found.index
    push(text.slice(cursor, start), false)
    const folded = foldText(word)
    // Longest typed word first, so "chicken" wins over "chi" when both are typed.
    const token = tokens.filter((candidate) => folded.startsWith(candidate)).sort((a, b) => b.length - a.length)[0]
    if (token) {
      push(word.slice(0, token.length), true)
      push(word.slice(token.length), false)
    } else {
      push(word, false)
    }
    cursor = start + word.length
  }
  push(text.slice(cursor), false)
  return segments
}
