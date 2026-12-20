import { describe, expect, it } from 'vitest'
import { buildMenuCells } from '@/lib/menu/menu-cells'

const library = [{ key: 'chole bhature', url: 'https://x/chole.webp' }]

describe('buildMenuCells', () => {
  it('always returns 21 cells in weekday then meal order', () => {
    const cells = buildMenuCells([], library)
    expect(cells).toHaveLength(21)
    expect(cells[0]).toMatchObject({ weekday: 1, mealType: 'breakfast' })
    expect(cells[1]).toMatchObject({ weekday: 1, mealType: 'lunch' })
    expect(cells[20]).toMatchObject({ weekday: 7, mealType: 'dinner' })
    expect(cells.every((cell) => cell.dishes.length === 0)).toBe(true)
  })

  it('fills a cell with dishes, attaching pictures by name', () => {
    const cells = buildMenuCells([{ day_of_week: 3, meal_type: 'lunch', menu_items: ['Chole Bhature', 'Salad'], is_available: true }], library)
    const lunch = cells.find((cell) => cell.weekday === 3 && cell.mealType === 'lunch')
    expect(lunch?.dishes).toEqual([
      { name: 'Chole Bhature', pictureUrl: 'https://x/chole.webp' },
      { name: 'Salad', pictureUrl: null },
    ])
  })

  it('leaves unavailable entries and other meals empty', () => {
    const cells = buildMenuCells([{ day_of_week: 1, meal_type: 'dinner', menu_items: ['Dal'], is_available: false }], library)
    expect(cells.find((cell) => cell.weekday === 1 && cell.mealType === 'dinner')?.dishes).toEqual([])
  })
})
