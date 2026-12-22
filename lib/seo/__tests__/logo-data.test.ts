import { describe, expect, it } from 'vitest'
import { LOGO_DATA_URI } from '@/lib/seo/logo-data'

describe('embedded logo', () => {
  it('is a PNG data URI', () => {
    expect(LOGO_DATA_URI.startsWith('data:image/png;base64,')).toBe(true)
  })

  it('decodes to real PNG bytes', () => {
    const bytes = Buffer.from(LOGO_DATA_URI.split(',')[1], 'base64')
    expect(Array.from(bytes.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    expect(bytes.length).toBeGreaterThan(1000)
  })
})
