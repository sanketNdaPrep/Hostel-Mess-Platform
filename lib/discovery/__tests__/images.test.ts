import { describe, expect, it } from 'vitest'
import { canOptimizeImage } from '../images'

const SUPABASE = 'https://abc.supabase.co'

describe('canOptimizeImage', () => {
  it('accepts public files in the project storage', () => {
    expect(canOptimizeImage(`${SUPABASE}/storage/v1/object/public/covers/a/b.jpg`, SUPABASE)).toBe(true)
  })

  it('rejects other hosts, including look-alike hosts', () => {
    expect(canOptimizeImage('https://example.com/storage/v1/object/public/a.jpg', SUPABASE)).toBe(false)
    expect(canOptimizeImage('https://abc.supabase.co.evil.com/storage/v1/object/public/a.jpg', SUPABASE)).toBe(false)
  })

  it('rejects private storage paths, query strings and plain http', () => {
    expect(canOptimizeImage(`${SUPABASE}/storage/v1/object/sign/covers/a.jpg`, SUPABASE)).toBe(false)
    expect(canOptimizeImage(`${SUPABASE}/storage/v1/object/public/covers/a.jpg?token=1`, SUPABASE)).toBe(false)
    expect(canOptimizeImage('http://abc.supabase.co/storage/v1/object/public/a.jpg', SUPABASE)).toBe(false)
  })

  it('rejects everything when the project URL is missing or the url is invalid', () => {
    expect(canOptimizeImage(`${SUPABASE}/storage/v1/object/public/a.jpg`, undefined)).toBe(false)
    expect(canOptimizeImage('not a url', SUPABASE)).toBe(false)
  })
})
