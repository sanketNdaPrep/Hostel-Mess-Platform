import { MENU_MEAL_ORDER, type MenuMealType, type WeeklyMenuEntry } from '@/lib/menu/current-meal'
import { matchDishPictures, type DishLibraryEntry, type MenuDish } from '@/lib/menu/dish-pictures'

export interface MenuCell {
  /** ISO weekday, 1 = Monday … 7 = Sunday. */
  weekday: number
  mealType: MenuMealType
  dishes: MenuDish[]
}

/**
 * One cell for every weekday and meal (21 in all), each with its dishes matched to the owner's pictures.
 * A meal the owner has not listed, or has marked unavailable, gets an empty `dishes` list so the screen can
 * say so instead of hiding the tab.
 */
export function buildMenuCells(menu: readonly WeeklyMenuEntry[], library: readonly DishLibraryEntry[]): MenuCell[] {
  const cells: MenuCell[] = []
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    for (const mealType of MENU_MEAL_ORDER) {
      const entry = menu.find((item) => item.day_of_week === weekday && item.meal_type === mealType && item.is_available)
      cells.push({ weekday, mealType, dishes: entry ? matchDishPictures(entry.menu_items, library) : [] })
    }
  }
  return cells
}
