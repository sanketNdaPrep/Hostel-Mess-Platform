import { describe, expect, it } from 'vitest'
import { foldText, highlightSegments, searchTokens } from '@/lib/discovery/search/highlight'

const join = (segments: { text: string; match: boolean }[]) => segments.map((s) => (s.match ? '[' + s.text + ']' : s.text)).join('')

describe('highlightSegments', () => {
  it('marks only the typed start of a word', () => {
    expect(join(highlightSegments('Chicken Thali', 'chi'))).toBe('[Chi]cken Thali')
  })

  it('marks every word that matches a typed word', () => {
    expect(join(highlightSegments('Veg Thali and Chicken Thali', 'thali chi'))).toBe('Veg [Thali] and [Chi]cken [Thali]')
  })

  it('ignores accents and capital letters', () => {
    expect(join(highlightSegments('Café Maa', 'CAF'))).toBe('[Caf]é Maa')
  })

  it('keeps the original text and punctuation', () => {
    const text = 'Lalpur, Ranchi (Near Chowk)'
    expect(highlightSegments(text, 'ran').map((s) => s.text).join('')).toBe(text)
  })

  it('does not mark the middle of a word', () => {
    expect(join(highlightSegments('Ranchi', 'chi'))).toBe('Ranchi')
  })

  it('returns plain text for empty or ignored queries', () => {
    expect(highlightSegments('Dal Rice', '')).toEqual([{ text: 'Dal Rice', match: false }])
    expect(highlightSegments('Ka Ghar', 'ka')).toEqual([{ text: 'Ka Ghar', match: false }])
    expect(highlightSegments('', 'dal')).toEqual([])
  })

  it('prefers the longest typed word', () => {
    expect(join(highlightSegments('Chicken', 'chi chicken'))).toBe('[Chicken]')
  })
})

describe('tokens', () => {
  it('folds and splits', () => {
    expect(foldText('Crème')).toBe('creme')
    expect(searchTokens('  Ghar ka  Khana ')).toEqual(['ghar', 'khana'])
  })
})
