'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { z } from 'zod'
import { PUBLIC_LISTINGS_TAG } from '@/lib/discovery/public-listings'
import {
  MAX_DISH_NAME_LENGTH,
  cleanDishName,
  normalizeDishName,
  parseMenuItems,
} from '@/lib/menu/dish-name'
import {
  MESS_PHOTOS_BUCKET,
  isOwnMessPhotoPath,
  messPhotoPathFromPublicUrl,
  messPhotoPublicUrl,
  type MessPhotoFolder,
} from '@/lib/menu/storage-paths'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'

export type PhotoActionResult =
  | { success: true; message: string }
  | { success: false; message: string }

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'] as const

// Files are uploaded by the browser straight into the owner's own folder of the `mess-photos` bucket
// (storage policies decide who may write there). These actions then record the picture in the database
// with the signed-in owner's own session, so Row Level Security stays the real guard. Everything the browser
// sends (paths, names, text) is validated again here, and the public address is built on the server.

type Supabase = Awaited<ReturnType<typeof createClient>>

function text(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' ? value : undefined
}

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback
}

function refresh(): void {
  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  revalidateTag(PUBLIC_LISTINGS_TAG, 'max')
}

/** Best effort: a leftover file is harmless, a failed cleanup must never hide the real result. */
async function removeFiles(supabase: Supabase, paths: string[]): Promise<void> {
  const unique = Array.from(new Set(paths.filter(Boolean)))
  if (unique.length === 0) return
  try {
    await supabase.storage.from(MESS_PHOTOS_BUCKET).remove(unique)
  } catch {
    // ignore
  }
}

function pathFor(messId: string, folder: MessPhotoFolder, path: string | undefined): string | null {
  return path && isOwnMessPhotoPath(path, messId, folder) ? path : null
}

// ------------------------------------------------------------------ cover

const coverSchema = z.object({ messId: z.string().uuid(), path: z.string().min(1).max(300) })

export async function saveMessCover(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = coverSchema.safeParse({ messId: text(formData, 'mess_id'), path: text(formData, 'path') })
  if (!parsed.success) return { success: false, message: 'The cover picture could not be saved.' }
  const { messId } = parsed.data
  const path = pathFor(messId, 'cover', parsed.data.path)
  const url = path ? messPhotoPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL, path) : null
  if (!path || !url) return { success: false, message: 'That picture is not stored in your mess folder.' }

  const supabase = await createClient()
  const previous = await supabase.from('messes').select('cover_image_url').eq('id', messId).maybeSingle()
  const { data, error } = await supabase.from('messes').update({ cover_image_url: url }).eq('id', messId).select('id')
  if (error || !data || data.length !== 1) {
    await removeFiles(supabase, [path])
    return { success: false, message: 'The cover picture could not be saved. Check that this mess belongs to your account.' }
  }

  const oldPath = messPhotoPathFromPublicUrl(previous.data?.cover_image_url, process.env.NEXT_PUBLIC_SUPABASE_URL)
  if (oldPath && oldPath !== path && isOwnMessPhotoPath(oldPath, messId, 'cover')) await removeFiles(supabase, [oldPath])
  refresh()
  return { success: true, message: 'Cover picture saved.' }
}

export async function removeMessCover(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = z.object({ messId: z.string().uuid() }).safeParse({ messId: text(formData, 'mess_id') })
  if (!parsed.success) return { success: false, message: 'The cover picture could not be removed.' }

  const supabase = await createClient()
  const previous = await supabase.from('messes').select('cover_image_url').eq('id', parsed.data.messId).maybeSingle()
  const { data, error } = await supabase.from('messes').update({ cover_image_url: null }).eq('id', parsed.data.messId).select('id')
  if (error || !data || data.length !== 1) return { success: false, message: 'The cover picture could not be removed.' }

  const oldPath = messPhotoPathFromPublicUrl(previous.data?.cover_image_url, process.env.NEXT_PUBLIC_SUPABASE_URL)
  if (oldPath && isOwnMessPhotoPath(oldPath, parsed.data.messId, 'cover')) await removeFiles(supabase, [oldPath])
  refresh()
  return { success: true, message: 'Cover picture removed.' }
}

// ---------------------------------------------------------------- gallery

const gallerySchema = z.object({
  messId: z.string().uuid(),
  path: z.string().min(1).max(300),
  kind: z.enum(['kitchen', 'dining', 'other']),
  caption: z.string().trim().max(120, 'The caption is too long (120 characters at most).').optional(),
})

export async function addGalleryPhoto(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const caption = text(formData, 'caption')?.trim()
  const parsed = gallerySchema.safeParse({
    messId: text(formData, 'mess_id'),
    path: text(formData, 'path'),
    kind: text(formData, 'kind'),
    caption: caption ? caption : undefined,
  })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'The photo could not be saved.') }
  const path = pathFor(parsed.data.messId, 'gallery', parsed.data.path)
  if (!path) return { success: false, message: 'That picture is not stored in your mess folder.' }

  const supabase = await createClient()
  const { error } = await supabase.from('mess_photos').insert({
    mess_id: parsed.data.messId,
    kind: parsed.data.kind,
    storage_path: path,
    caption: parsed.data.caption ?? null,
  })
  if (error) {
    await removeFiles(supabase, [path])
    if (error.code === 'P0001') return { success: false, message: 'You can show up to 10 photos. Delete one to add another.' }
    return { success: false, message: 'The photo could not be saved. Please try again.' }
  }
  refresh()
  return { success: true, message: 'Photo added.' }
}

const idSchema = z.object({ id: z.string().uuid() })

export async function deleteGalleryPhoto(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = idSchema.safeParse({ id: text(formData, 'photo_id') })
  if (!parsed.success) return { success: false, message: 'That photo could not be deleted.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('mess_photos').delete().eq('id', parsed.data.id).select('storage_path')
  if (error || !data || data.length !== 1) return { success: false, message: 'That photo could not be deleted.' }
  await removeFiles(supabase, [data[0].storage_path])
  refresh()
  return { success: true, message: 'Photo deleted.' }
}

// ----------------------------------------------------------- dish library

const dishSchema = z.object({
  messId: z.string().uuid(),
  path: z.string().min(1).max(300),
  name: z
    .string()
    .min(1, 'Enter the dish name.')
    .max(MAX_DISH_NAME_LENGTH, `Dish name is too long (${MAX_DISH_NAME_LENGTH} characters at most).`),
})

export async function saveDishPhoto(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = dishSchema.safeParse({
    messId: text(formData, 'mess_id'),
    path: text(formData, 'path'),
    name: cleanDishName(text(formData, 'dish_name') ?? ''),
  })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'The dish picture could not be saved.') }
  const path = pathFor(parsed.data.messId, 'dishes', parsed.data.path)
  if (!path) return { success: false, message: 'That picture is not stored in your mess folder.' }

  const supabase = await createClient()
  const key = normalizeDishName(parsed.data.name)
  if (!key || key.length > MAX_DISH_NAME_LENGTH) {
    await removeFiles(supabase, [path])
    return { success: false, message: 'Use letters or numbers in the dish name.' }
  }

  const { error } = await supabase.from('mess_dish_photos').insert({
    mess_id: parsed.data.messId,
    dish_name: parsed.data.name,
    dish_key: key,
    image_path: path,
  })
  if (error) {
    await removeFiles(supabase, [path])
    if (error.code === '23505') return { success: false, message: 'You already have a picture for this dish. Delete it first to replace it.' }
    if (error.code === 'P0001') return { success: false, message: 'You can keep up to 200 dish pictures. Delete one to add another.' }
    return { success: false, message: 'The dish picture could not be saved. Please try again.' }
  }
  refresh()
  return { success: true, message: 'Dish picture saved.' }
}

export async function deleteDishPhoto(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = idSchema.safeParse({ id: text(formData, 'photo_id') })
  if (!parsed.success) return { success: false, message: 'That dish picture could not be deleted.' }

  const supabase = await createClient()
  const { data, error } = await supabase.from('mess_dish_photos').delete().eq('id', parsed.data.id).select('image_path')
  if (error || !data || data.length !== 1) return { success: false, message: 'That dish picture could not be deleted.' }
  await removeFiles(supabase, [data[0].image_path])
  refresh()
  return { success: true, message: 'Dish picture deleted.' }
}

// ------------------------------------------------------------ weekly menu

const menuDaySchema = z.object({
  messId: z.string().uuid(),
  day: z.coerce.number().int().min(1).max(7),
  everyDay: z.boolean(),
})

/** Saves the three meals of one weekday (or of every weekday). A meal left empty is removed from the menu. */
export async function saveMenuDay(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = menuDaySchema.safeParse({
    messId: text(formData, 'mess_id'),
    day: text(formData, 'day_of_week'),
    everyDay: text(formData, 'every_day') === 'on',
  })
  if (!parsed.success) return { success: false, message: 'Choose a day and try again.' }

  const meals = new Map<(typeof MEAL_TYPES)[number], string[]>()
  for (const meal of MEAL_TYPES) {
    const items = parseMenuItems(text(formData, meal) ?? '')
    if (items.error) return { success: false, message: `${meal[0].toUpperCase()}${meal.slice(1)}: ${items.error}` }
    meals.set(meal, items.items)
  }

  const days = parsed.data.everyDay ? [1, 2, 3, 4, 5, 6, 7] : [parsed.data.day]
  const supabase = await createClient()
  const rows = days.flatMap((day) =>
    MEAL_TYPES.filter((meal) => (meals.get(meal) ?? []).length > 0).map((meal) => ({
      mess_id: parsed.data.messId,
      day_of_week: day,
      meal_type: meal,
      menu_items: meals.get(meal) ?? [],
      is_available: true,
    }))
  )
  const emptyMeals = MEAL_TYPES.filter((meal) => (meals.get(meal) ?? []).length === 0)

  if (rows.length > 0) {
    const { error } = await supabase.from('mess_weekly_menu').upsert(rows, { onConflict: 'mess_id,day_of_week,meal_type' })
    if (error) return { success: false, message: 'The menu could not be saved. Check that this mess belongs to your account.' }
  }
  if (emptyMeals.length > 0) {
    const { error } = await supabase
      .from('mess_weekly_menu')
      .delete()
      .eq('mess_id', parsed.data.messId)
      .in('day_of_week', days)
      .in('meal_type', emptyMeals)
    if (error) return { success: false, message: 'The menu was saved but empty meals could not be cleared. Please try again.' }
  }
  refresh()
  return { success: true, message: parsed.data.everyDay ? 'Menu saved for every day.' : 'Menu saved for this day.' }
}

// ----------------------------------------------------------- pricing note

const noteSchema = z.object({
  messId: z.string().uuid(),
  note: z.string().trim().max(500, 'The note is too long (500 characters at most).'),
})

export async function savePricingNote(formData: FormData): Promise<PhotoActionResult> {
  await requireRole('mess_owner')
  const parsed = noteSchema.safeParse({ messId: text(formData, 'mess_id'), note: text(formData, 'pricing_note') ?? '' })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'The note could not be saved.') }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('messes')
    .update({ pricing_note: parsed.data.note ? parsed.data.note : null })
    .eq('id', parsed.data.messId)
    .select('id')
  if (error || !data || data.length !== 1) {
    return { success: false, message: 'The note could not be saved. Check that this mess belongs to your account.' }
  }
  refresh()
  return { success: true, message: 'Saved. Students will see this on your mess page.' }
}
