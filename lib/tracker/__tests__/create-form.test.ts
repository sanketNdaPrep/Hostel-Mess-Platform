import { describe, expect, it } from 'vitest'
import { parseTrackerForm, rupeesToMinor, trackerStartDateRange, type RawTrackerForm } from '@/lib/tracker/create-form'

const TODAY = '2026-12-30'
const MESS_ID = '3f2b8a40-5c1d-4e7a-9b6f-0a1b2c3d4e5f'

function raw(overrides: Partial<RawTrackerForm> = {}): RawTrackerForm {
  return {
    messId: '',
    messName: 'Maa Annapurna Mess',
    serviceType: 'mess_dine_in',
    meals: ['lunch', 'dinner'],
    days: ['1', '2', '3', '4', '5', '6'],
    startDate: '2026-12-30',
    planUnit: 'meals',
    planQuantity: '60',
    skipsExtendPlan: 'yes',
    price: '',
    ...overrides,
  }
}

function errorsOf(overrides: Partial<RawTrackerForm>) {
  const result = parseTrackerForm(raw(overrides), TODAY)
  return result.ok ? null : result.errors
}

describe('rupeesToMinor', () => {
  it('reads plain, comma and decimal amounts', () => {
    expect(rupeesToMinor('3500')).toBe(350000)
    expect(rupeesToMinor('3,500')).toBe(350000)
    expect(rupeesToMinor('₹ 3500.5')).toBe(350050)
    expect(rupeesToMinor('0')).toBe(0)
  })
  it('refuses anything else', () => {
    expect(rupeesToMinor('-5')).toBeNull()
    expect(rupeesToMinor('12.345')).toBeNull()
    expect(rupeesToMinor('abc')).toBeNull()
    expect(rupeesToMinor('')).toBeNull()
  })
})

describe('parseTrackerForm', () => {
  it('builds one slot for every chosen day and meal, Monday first', () => {
    const result = parseTrackerForm(raw({ days: ['3', '1'], meals: ['dinner', 'lunch'] }), TODAY)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.slots).toEqual([
      { weekday: 1, mealType: 'dinner' },
      { weekday: 1, mealType: 'lunch' },
      { weekday: 3, mealType: 'dinner' },
      { weekday: 3, mealType: 'lunch' },
    ])
    expect(result.value.skipsExtendPlan).toBe(true)
    expect(result.value.pricePaidMinor).toBeNull()
    expect(result.value.messId).toBeNull()
  })

  it('keeps a linked mess id and the price in paise', () => {
    const result = parseTrackerForm(raw({ messId: MESS_ID, messName: '', price: '3,500', skipsExtendPlan: 'no' }), TODAY)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.messId).toBe(MESS_ID)
    expect(result.value.pricePaidMinor).toBe(350000)
    expect(result.value.skipsExtendPlan).toBe(false)
  })

  it('ignores duplicates and unknown values in the meal and day lists', () => {
    const result = parseTrackerForm(raw({ meals: ['lunch', 'lunch', 'snack'], days: ['1', '1', '9', 'x'] }), TODAY)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.slots).toEqual([{ weekday: 1, mealType: 'lunch' }])
  })

  it('needs a name for a custom mess, but not for a linked one', () => {
    expect(errorsOf({ messName: ' a ' })?.messName).toBeDefined()
    expect(errorsOf({ messId: 'not-a-uuid' })?.messName).toBeDefined()
    expect(errorsOf({ messName: 'x'.repeat(81) })?.messName).toBeDefined()
    expect(errorsOf({ messId: MESS_ID, messName: '' })).toBeNull()
  })

  it('needs at least one meal and one day', () => {
    expect(errorsOf({ meals: [] })?.meals).toBeDefined()
    expect(errorsOf({ days: [] })?.days).toBeDefined()
  })

  it('keeps the start date inside the database window', () => {
    const range = trackerStartDateRange(TODAY)
    expect(range).toEqual({ min: '2025-12-30', max: '2027-04-29' })
    expect(errorsOf({ startDate: range.min })).toBeNull()
    expect(errorsOf({ startDate: range.max })).toBeNull()
    expect(errorsOf({ startDate: '2025-12-29' })?.startDate).toBeDefined()
    expect(errorsOf({ startDate: '2027-04-30' })?.startDate).toBeDefined()
    expect(errorsOf({ startDate: '2026-02-30' })?.startDate).toBeDefined()
    expect(errorsOf({ startDate: '' })?.startDate).toBeDefined()
  })

  it('checks the plan size against the limit for its unit', () => {
    expect(errorsOf({ planUnit: 'meals', planQuantity: '2000' })).toBeNull()
    expect(errorsOf({ planUnit: 'meals', planQuantity: '2001' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planUnit: 'days', planQuantity: '400' })).toBeNull()
    expect(errorsOf({ planUnit: 'days', planQuantity: '401' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planUnit: 'months', planQuantity: '12' })).toBeNull()
    expect(errorsOf({ planUnit: 'months', planQuantity: '13' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planQuantity: '0' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planQuantity: '2.5' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planQuantity: '' })?.planQuantity).toBeDefined()
    expect(errorsOf({ planUnit: 'weeks' })?.planUnit).toBeDefined()
  })

  it('needs an answer about skipped meals and a sensible price', () => {
    expect(errorsOf({ skipsExtendPlan: '' })?.skipsExtendPlan).toBeDefined()
    expect(errorsOf({ price: '100000' })).toBeNull()
    expect(errorsOf({ price: '100001' })?.price).toBeDefined()
    expect(errorsOf({ price: 'free' })?.price).toBeDefined()
    expect(errorsOf({ serviceType: 'pickup' })?.serviceType).toBeDefined()
  })

  it('reports every problem at once', () => {
    const errors = errorsOf({ messName: '', meals: [], days: [], startDate: '', planQuantity: '' })
    expect(Object.keys(errors ?? {}).sort()).toEqual(['days', 'meals', 'messName', 'planQuantity', 'startDate'])
  })
})
