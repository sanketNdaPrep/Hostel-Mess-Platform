import { describe, expect, it } from 'vitest'
import { buildDirectionsUrl, buildMapsUrl } from '@/lib/discovery/maps'

const base = 'https://www.google.com/maps/search/?api=1&query='

describe('buildMapsUrl', () => {
  it('uses the map pin when there is one', () => {
    expect(buildMapsUrl({ latitude: 28.6139, longitude: 77.209, addressParts: ['Sector 5'] })).toBe(base + encodeURIComponent('28.6139,77.209'))
  })

  it('falls back to the written address, skipping empty parts', () => {
    expect(buildMapsUrl({ latitude: null, longitude: null, addressParts: ['12 Hostel Road', '', null, 'Pune', undefined, 'Maharashtra'] })).toBe(
      base + encodeURIComponent('12 Hostel Road, Pune, Maharashtra')
    )
  })

  it('never lets an address add URL parameters', () => {
    const url = buildMapsUrl({ latitude: null, longitude: null, addressParts: ['x&query=evil#frag'] })
    expect(url).toBe(base + encodeURIComponent('x&query=evil#frag'))
    expect(new URL(url as string).searchParams.get('query')).toBe('x&query=evil#frag')
  })

  it('ignores an out-of-range or half-set pin', () => {
    expect(buildMapsUrl({ latitude: 95, longitude: 10, addressParts: ['Pune'] })).toBe(base + 'Pune')
    expect(buildMapsUrl({ latitude: 10, longitude: null, addressParts: ['Pune'] })).toBe(base + 'Pune')
  })

  it('is null with no pin and no address', () => {
    expect(buildMapsUrl({ latitude: null, longitude: null, addressParts: [' ', null] })).toBeNull()
  })
})

describe('buildDirectionsUrl', () => {
  const dir = 'https://www.google.com/maps/dir/?api=1&destination='

  it('points at the pin, else the address, else nothing', () => {
    expect(buildDirectionsUrl({ latitude: 23.37, longitude: 85.32, addressParts: ['Upper Bazar'] })).toBe(dir + encodeURIComponent('23.37,85.32'))
    expect(buildDirectionsUrl({ latitude: null, longitude: null, addressParts: ['Upper Bazar', 'Ranchi'] })).toBe(dir + encodeURIComponent('Upper Bazar, Ranchi'))
    expect(buildDirectionsUrl({ latitude: null, longitude: null, addressParts: [null] })).toBeNull()
  })

  it('never lets an address add URL parameters', () => {
    const url = buildDirectionsUrl({ latitude: null, longitude: null, addressParts: ['x&destination=evil'] })
    expect(new URL(url as string).searchParams.get('destination')).toBe('x&destination=evil')
  })
})
