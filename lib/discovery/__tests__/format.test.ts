import { describe, expect, it } from 'vitest'
import { foodBadgeVariant, foodLabel, formatDate, formatInr, messInitial } from '@/lib/discovery/format'

describe('formatInr', () => {
  it('converts paise to whole rupees with the Indian grouping', () => {
    expect(formatInr(350000)).toContain('3,500')
    expect(formatInr(350000)).toContain('₹')
    expect(formatInr(10000000)).toContain('1,00,000')
  })

  it('drops fractional rupees', () => {
    expect(formatInr(12050)).not.toContain('.')
  })
})

describe('formatDate', () => {
  it('formats a plain ISO date without shifting the day', () => {
    expect(formatDate('2026-12-14')).toBe('14 Dec 2026')
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
  })
})

describe('food helpers', () => {
  it('labels every diet', () => {
    expect(foodLabel('veg')).toBe('Vegetarian')
    expect(foodLabel('non_veg')).toBe('Non-vegetarian')
    expect(foodLabel('both')).toBe('Veg & non-veg')
    expect(foodLabel(null)).toBe('Diet not listed')
  })

  it('picks a badge colour per diet', () => {
    expect(foodBadgeVariant('veg')).toBe('success')
    expect(foodBadgeVariant('non_veg')).toBe('danger')
    expect(foodBadgeVariant('both')).toBe('muted')
    expect(foodBadgeVariant(null)).toBe('muted')
  })
})

describe('messInitial', () => {
  it('uses the first letter of the name in capitals', () => {
    expect(messInitial('binita mess')).toBe('B')
    expect(messInitial('  Rahul Tiffin ')).toBe('R')
  })

  it('skips leading symbols and keeps non-English letters', () => {
    expect(messInitial('"Maa" Bhojnalaya')).toBe('M')
    expect(messInitial('अन्नपूर्णा')).toBe('अ')
  })

  it('falls back to a question mark when there is nothing to show', () => {
    expect(messInitial('   ')).toBe('?')
    expect(messInitial('---')).toBe('?')
  })
})
