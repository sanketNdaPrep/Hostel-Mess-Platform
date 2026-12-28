import { describe, expect, it } from 'vitest'
import { MAX_RECENT_SEARCHES, addRecentSearch, parseRecentSearches, removeRecentSearch } from '@/lib/discovery/search/recent'

describe('recent searches', () => {
  it('puts the newest first and drops repeats regardless of capitals', () => {
    expect(addRecentSearch(['dal', 'Roti'], 'roti')).toEqual(['roti', 'dal'])
  })

  it('keeps at most six', () => {
    let list: string[] = []
    for (let i = 0; i < 10; i++) list = addRecentSearch(list, 'item ' + i)
    expect(list).toHaveLength(MAX_RECENT_SEARCHES)
    expect(list[0]).toBe('item 9')
  })

  it('ignores empty and very long text', () => {
    expect(addRecentSearch(['a'], '   ')).toEqual(['a'])
    expect(addRecentSearch(['a'], 'x'.repeat(101))).toEqual(['a'])
  })

  it('removes one entry', () => {
    expect(removeRecentSearch(['a', 'B'], 'b')).toEqual(['a'])
  })

  it('reads saved data defensively', () => {
    expect(parseRecentSearches('nope')).toEqual([])
    expect(parseRecentSearches(['dal', 5, null, ' ', 'Dal', 'x'.repeat(200), 'rice'])).toEqual(['dal', 'rice'])
  })
})
