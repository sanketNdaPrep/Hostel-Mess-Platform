export type MediaMealType = 'breakfast' | 'lunch' | 'dinner'

export type MediaGalleryPhoto = { id: string; kind: string; caption: string | null; url: string }

export type MediaDishPhoto = { id: string; name: string; key: string; url: string }

export type MediaMenuEntry = { day: number; meal: MediaMealType; items: string[] }

/** Everything the owner's pictures-and-menu section shows for one mess (built on the server). */
export type MessMediaData = {
  messId: string
  messName: string
  coverUrl: string | null
  pricingNote: string
  gallery: MediaGalleryPhoto[]
  dishes: MediaDishPhoto[]
  menu: MediaMenuEntry[]
}

export const MAX_GALLERY_PHOTOS = 10
export const MAX_DISH_PHOTOS = 200

export const KIND_LABELS: Record<string, string> = { kitchen: 'Kitchen', dining: 'Dining area', other: 'Other' }
