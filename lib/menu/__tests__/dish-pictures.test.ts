import { describe, expect, it } from 'vitest'
import { matchDishPictures } from '@/lib/menu/dish-pictures'

const library = [
  { key: 'chole bhature', url: 'https://x/chole.webp' },
  { key: 'jeera rice', url: 'https://x/rice.webp' },
]

describe('matchDishPictures', () => {
  it('finds the picture however the name is typed', () => {
    const result = matchDishPictures(['Chole Bhature', 'chole-bhature', '  CHOLE   BHATURE! '], library)
    expect(result.map((dish) => dish.pictureUrl)).toEqual(Array(3).fill('https://x/chole.webp'))
  })

  it('keeps the owner\'s own spelling as the shown name', () => {
    expect(matchDishPictures(['Jeera  Rice'], library)[0]).toEqual({ name: 'Jeera  Rice', pictureUrl: 'https://x/rice.webp' })
  })

  it('gives null (text only) when the owner has no picture for a dish', () => {
    expect(matchDishPictures(['Salad'], library)).toEqual([{ name: 'Salad', pictureUrl: null }])
  })

  it('never matches a partial name to a different dish', () => {
    expect(matchDishPictures(['Chole', 'Chole Bhature Combo'], library).map((dish) => dish.pictureUrl)).toEqual([null, null])
  })

  it('keeps the menu order and handles an empty library or menu', () => {
    expect(matchDishPictures(['Salad', 'Jeera Rice'], library).map((dish) => dish.name)).toEqual(['Salad', 'Jeera Rice'])
    expect(matchDishPictures(['Salad'], [])[0].pictureUrl).toBeNull()
    expect(matchDishPictures([], library)).toEqual([])
  })

  it('matches Hindi names and keeps the first picture when keys repeat', () => {
    const hindi = [
      { key: 'छोले भटूरे', url: 'https://x/hindi.webp' },
      { key: 'छोले भटूरे', url: 'https://x/second.webp' },
    ]
    expect(matchDishPictures(['छोले  भटूरे'], hindi)[0].pictureUrl).toBe('https://x/hindi.webp')
  })
})
