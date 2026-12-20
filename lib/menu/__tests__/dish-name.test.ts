import { describe, expect, it } from 'vitest'
import { MAX_DISH_NAME_LENGTH, MAX_MENU_ITEMS, cleanDishName, normalizeDishName, parseMenuItems } from '@/lib/menu/dish-name'

describe('normalizeDishName', () => {
  it('ignores case, extra spaces and punctuation', () => {
    expect(normalizeDishName('Chole  Bhature!')).toBe('chole bhature')
    expect(normalizeDishName('  CHOLE-bhature ')).toBe('chole bhature')
    expect(normalizeDishName('chole, bhature.')).toBe('chole bhature')
  })

  it('treats full-width and decorated characters like plain ones', () => {
    expect(normalizeDishName('Ｐａｎｅｅｒ Tikka')).toBe('paneer tikka')
    expect(normalizeDishName('Dal 🍛 Fry')).toBe('dal fry')
  })

  it('keeps digits and different dishes apart', () => {
    expect(normalizeDishName('Roti (2)')).toBe('roti 2')
    expect(normalizeDishName('Roti')).not.toBe(normalizeDishName('Roti 2'))
    expect(normalizeDishName('Paneer Tikka')).not.toBe(normalizeDishName('Paneer Tikka Masala'))
  })

  it('keeps Hindi letters together with their vowel signs', () => {
    expect(normalizeDishName('छोले  भटूरे!')).toBe('छोले भटूरे')
    expect(normalizeDishName('छोले भटूरे')).toBe(normalizeDishName('छोले-भटूरे'))
  })

  it('returns an empty key when nothing readable is left', () => {
    expect(normalizeDishName('!!! ---')).toBe('')
    expect(normalizeDishName('   ')).toBe('')
  })
})

describe('cleanDishName', () => {
  it('collapses whitespace but keeps the owner spelling', () => {
    expect(cleanDishName('  Chole   Bhature ')).toBe('Chole Bhature')
    expect(cleanDishName('Chole\tBhature')).toBe('Chole Bhature')
  })
})

describe('parseMenuItems', () => {
  it('splits on new lines and commas and trims', () => {
    expect(parseMenuItems('Chole Bhature\n Rice , Salad\r\n\n').items).toEqual(['Chole Bhature', 'Rice', 'Salad'])
  })

  it('drops repeats written differently and names with nothing readable', () => {
    const parsed = parseMenuItems('Dal Fry\ndal  fry!\n---\nRoti')
    expect(parsed.error).toBeNull()
    expect(parsed.items).toEqual(['Dal Fry', 'Roti'])
  })

  it('returns an empty list for blank text', () => {
    expect(parseMenuItems('  \n ,, ')).toEqual({ items: [], error: null })
  })

  it('rejects a dish name that is too long', () => {
    const parsed = parseMenuItems('x'.repeat(MAX_DISH_NAME_LENGTH + 1))
    expect(parsed.items).toEqual([])
    expect(parsed.error).toContain('too long')
  })

  it('rejects more than the allowed number of dishes', () => {
    const many = Array.from({ length: MAX_MENU_ITEMS + 1 }, (_, i) => `Dish ${i}`).join('\n')
    expect(parseMenuItems(many).error).toContain(String(MAX_MENU_ITEMS))
    const ok = Array.from({ length: MAX_MENU_ITEMS }, (_, i) => `Dish ${i}`).join('\n')
    expect(parseMenuItems(ok).items).toHaveLength(MAX_MENU_ITEMS)
  })
})
