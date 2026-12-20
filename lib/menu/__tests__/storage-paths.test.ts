import { describe, expect, it } from 'vitest'
import {
  buildMessPhotoPath,
  isOwnMessPhotoPath,
  messPhotoPathFromPublicUrl,
  messPhotoPublicUrl,
} from '@/lib/menu/storage-paths'

const MESS = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const SUPABASE = 'https://abc.supabase.co'

describe('mess photo paths', () => {
  it('builds {mess}/{folder}/{file}.{ext}', () => {
    expect(buildMessPhotoPath(MESS, 'dishes', 'abc', 'webp')).toBe(`${MESS}/dishes/abc.webp`)
  })

  it('accepts only files directly inside the right folder of the same mess', () => {
    expect(isOwnMessPhotoPath(`${MESS}/dishes/a1.webp`, MESS, 'dishes')).toBe(true)
    expect(isOwnMessPhotoPath(`${OTHER}/dishes/a1.webp`, MESS, 'dishes')).toBe(false)
    expect(isOwnMessPhotoPath(`${MESS}/gallery/a1.webp`, MESS, 'dishes')).toBe(false)
    expect(isOwnMessPhotoPath(`${MESS}/dishes/sub/a1.webp`, MESS, 'dishes')).toBe(false)
    expect(isOwnMessPhotoPath(`${MESS}/dishes/..`, MESS, 'dishes')).toBe(false)
    expect(isOwnMessPhotoPath(`${MESS}/dishes/a b.webp`, MESS, 'dishes')).toBe(false)
    expect(isOwnMessPhotoPath(`${MESS}/dishes/`, MESS, 'dishes')).toBe(false)
  })

  it('makes a public address from the project URL', () => {
    expect(messPhotoPublicUrl(SUPABASE, `${MESS}/cover/a.webp`)).toBe(
      `${SUPABASE}/storage/v1/object/public/mess-photos/${MESS}/cover/a.webp`
    )
    expect(messPhotoPublicUrl(undefined, 'x')).toBeNull()
    expect(messPhotoPublicUrl('not a url', 'x')).toBeNull()
    expect(messPhotoPublicUrl('http://abc.supabase.co', 'x')).toBeNull()
  })

  it('reads the path back only from this project bucket', () => {
    const url = `${SUPABASE}/storage/v1/object/public/mess-photos/${MESS}/cover/a.webp`
    expect(messPhotoPathFromPublicUrl(url, SUPABASE)).toBe(`${MESS}/cover/a.webp`)
    expect(messPhotoPathFromPublicUrl(url + '?x=1', SUPABASE)).toBeNull()
    expect(messPhotoPathFromPublicUrl('https://evil.example/storage/v1/object/public/mess-photos/a', SUPABASE)).toBeNull()
    expect(messPhotoPathFromPublicUrl(`${SUPABASE}/storage/v1/object/public/mess-payment-qr/a.png`, SUPABASE)).toBeNull()
    expect(messPhotoPathFromPublicUrl(null, SUPABASE)).toBeNull()
  })
})
