import { describe, expect, it } from 'vitest'
import {
  buildGeocodeQueries,
  buildPinUpdateSql,
  cleanArea,
  isInsideRanchi,
  pickRanchiHit,
  stripPlusCode,
} from '../geocode'

describe('stripPlusCode', () => {
  it('removes a leading Google plus code', () => {
    expect(stripPlusCode('98F9+MM3, N Market Road, Upper Bazar, Ranchi')).toBe('N Market Road, Upper Bazar, Ranchi')
    expect(stripPlusCode('7875+Q2, Balsaring Road, Tupudana')).toBe('Balsaring Road, Tupudana')
  })

  it('leaves normal addresses alone', () => {
    expect(stripPlusCode('Kokar Industrial Area, Ranchi')).toBe('Kokar Industrial Area, Ranchi')
  })
})

describe('cleanArea', () => {
  it('drops rating text and brackets', () => {
    expect(cleanArea('Upper Bazar (Ratu Rd, Ward No. 20) · Zomato (via RG): 3.9/5 · 838 votes')).toBe('Upper Bazar')
    expect(cleanArea('Ratu Road · Kumhartoli')).toBe('Ratu Road, Kumhartoli')
    expect(cleanArea(null)).toBe('')
  })
})

describe('buildGeocodeQueries', () => {
  it('builds a most-specific-first ladder that always stays in Ranchi', () => {
    const queries = buildGeocodeQueries({
      name: 'Priya Tiffin service',
      area: 'Singh More / Hatia',
      address: 'House No. 206, Road No. 3A, Vikash Nagar, Latma Road, Singh More, Hatia, Ranchi, Jharkhand 834003',
    })
    expect(queries[0]).toBe('Road No. 3A, Vikash Nagar, Latma Road, Singh More, Hatia, Ranchi, Jharkhand')
    expect(queries).toContain('Priya Tiffin service, Singh More / Hatia, Ranchi, Jharkhand')
    expect(queries).toContain('Singh More, Hatia, Ranchi, Jharkhand')
    expect(queries.every((query) => query.endsWith('Ranchi, Jharkhand'))).toBe(true)
  })

  it('skips "near ..." fragments and has no duplicates', () => {
    const queries = buildGeocodeQueries({
      name: 'Madan Dhaba Bhojnalaya',
      area: 'Kokar',
      address: 'Lohardaga Road, near Madan Dhaba, Ayodhyapuri, Kokar, Ranchi, Jharkhand 834009',
    })
    expect(queries[0]).toBe('Lohardaga Road, Ayodhyapuri, Kokar, Ranchi, Jharkhand')
    expect(new Set(queries).size).toBe(queries.length)
  })

  it('still returns something when only the area is known', () => {
    expect(buildGeocodeQueries({ name: 'X Mess', area: 'Lalpur', address: null })).toEqual([
      'X Mess, Lalpur, Ranchi, Jharkhand',
      'Lalpur, Ranchi, Jharkhand',
    ])
    expect(buildGeocodeQueries({ name: 'X Mess', area: null, address: null })).toEqual([])
  })
})

describe('isInsideRanchi', () => {
  it('accepts Ranchi and rejects other places and bad numbers', () => {
    expect(isInsideRanchi(23.3441, 85.3096)).toBe(true)
    expect(isInsideRanchi(28.6139, 77.209)).toBe(false)
    expect(isInsideRanchi(Number.NaN, 85.3)).toBe(false)
  })
})

describe('pickRanchiHit', () => {
  it('takes the first hit inside Ranchi', () => {
    expect(
      pickRanchiHit([
        { lat: '28.61', lon: '77.20' },
        { lat: '23.37', lon: '85.32' },
      ])
    ).toEqual({ latitude: 23.37, longitude: 85.32 })
  })

  it('returns null for empty, malformed or outside results', () => {
    expect(pickRanchiHit([])).toBeNull()
    expect(pickRanchiHit('nope')).toBeNull()
    expect(pickRanchiHit([{ lat: 23.37, lon: 85.32 }])).toBeNull()
    expect(pickRanchiHit([{ lat: '1', lon: '2' }])).toBeNull()
  })
})

describe('buildPinUpdateSql', () => {
  it('writes only validated numbers and never overwrites existing pins', () => {
    const sql = buildPinUpdateSql([
      { sourceNumber: 3, latitude: 23.3712345678, longitude: 85.3212345678, queryIndex: 0 },
      { sourceNumber: 4, latitude: 40, longitude: 85.3, queryIndex: 1 },
      { sourceNumber: 5.5, latitude: 23.4, longitude: 85.3, queryIndex: 1 },
    ])
    expect(sql).toContain('(3, 23.371235, 85.321235)')
    expect(sql).not.toContain('(4,')
    expect(sql).not.toContain('5.5')
    expect(sql).toContain("location_precision = 'approximate'")
    expect(sql).toContain('m.latitude is null and m.longitude is null')
  })

  it('returns a harmless comment when there is nothing to store', () => {
    expect(buildPinUpdateSql([])).toBe('-- No pins to store.\n')
  })
})
