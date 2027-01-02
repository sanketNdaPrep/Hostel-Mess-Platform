import { z } from 'zod'
import {
  formatListedRating,
  parseDirectoryPhones,
  usefulDirectoryText,
  type DirectoryPhone,
  type ListedRating,
} from '@/lib/directory/listing-info'
import type { DiscoveryPlan } from '@/lib/discovery/types'
import type { DishLibraryEntry } from '@/lib/menu/dish-pictures'
import type { MealTimeSetting, WeeklyMenuEntry } from '@/lib/menu/current-meal'
import { messPhotoPublicUrl } from '@/lib/menu/storage-paths'
import type { createClient } from '@/utils/supabase/server'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

const messIdSchema = z.string().uuid()

export function parseMessId(value: string): string | null {
  const parsed = messIdSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export type DetailPhoto = { id: string; kind: string; caption: string | null; url: string }

/** Extra details of a mess that came from the Ranchi public directory (not enrolled in Meal Ledger yet). */
export type DirectoryInfo = {
  googleRating: ListedRating | null
  phones: DirectoryPhone[]
  foodDetails: string | null
  timings: string | null
  menuDetails: string | null
  pricingDetails: string | null
}

export type MessDetail = {
  id: string
  name: string
  description: string | null
  status: string
  foodType: string | null
  coverImageUrl: string | null
  pricingNote: string | null
  deliveryRadiusKm: number
  addressLine: string | null
  location: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  latitude: number | null
  longitude: number | null
  /** How exact the map pin is; null with a pin means the owner placed it. */
  locationPrecision: 'exact' | 'approximate' | null
  /** Set only for messes imported from the public directory. */
  directory: DirectoryInfo | null
  /** True while no owner has claimed an imported listing. */
  adminManaged: boolean
  averageRating: number | null
  reviewCount: number
  plans: DiscoveryPlan[]
  mealSettings: MealTimeSetting[]
  menu: WeeklyMenuEntry[]
  gallery: DetailPhoto[]
  dishLibrary: DishLibraryEntry[]
  /** Needed only by the checkout dialog; never rendered on the page itself. */
  payment: { upiId: string | null; phoneNumber: string | null; qrCodeUrl: string | null }
}

export type MessDetailResult =
  | { state: 'found'; detail: MessDetail; warnings: string[] }
  | { state: 'not-found' }
  | { state: 'error' }

/**
 * Everything the student's mess page shows, read with the student's own session so row-level security
 * decides what is visible (approved messes for everyone; a suspended mess only to its subscribers).
 * Side tables that fail to load do not hide the whole page: they are reported in `warnings`.
 */
export async function fetchMessDetail(supabase: ServerSupabaseClient, messId: string): Promise<MessDetailResult> {
  const { data: mess, error: messError } = await supabase
    .from('messes')
    .select(
      'id, name, description, status, food_type, cover_image_url, pricing_note, delivery_radius_km, address_line, location, city, state, postal_code, latitude, longitude, location_precision, directory_listing_id, admin_managed, upi_id, phone_number, qr_code_url'
    )
    .eq('id', messId)
    .maybeSingle()

  if (messError) return { state: 'error' }
  if (!mess) return { state: 'not-found' }

  const [plans, settings, menu, photos, dishes, rating, directoryRow] = await Promise.all([
    supabase
      .from('mess_plans')
      .select('id, name, entitled_meals, meal_types, billing_mode, price_minor, currency_code')
      .eq('mess_id', messId)
      .eq('is_active', true)
      .eq('currency_code', 'INR')
      .order('price_minor', { ascending: true }),
    supabase
      .from('mess_meal_settings')
      .select('meal_type, is_available, available_days, service_start_time, service_end_time')
      .eq('mess_id', messId),
    supabase.from('mess_weekly_menu').select('day_of_week, meal_type, menu_items, is_available').eq('mess_id', messId),
    supabase
      .from('mess_photos')
      .select('id, kind, caption, storage_path')
      .eq('mess_id', messId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase.from('mess_dish_photos').select('dish_key, image_path').eq('mess_id', messId),
    supabase.rpc('get_mess_rating_summary', { p_mess_ids: [messId] }),
    mess.directory_listing_id
      ? supabase
          .from('directory_listings')
          .select('listed_rating, listed_review_count, phone, food_details, timings, menu_details, pricing_details')
          .eq('id', mess.directory_listing_id)
          .maybeSingle()
      : Promise.resolve(null),
  ])

  const warnings: string[] = []
  if (plans.error) warnings.push('plans')
  if (settings.error) warnings.push('meal times')
  if (menu.error || dishes.error) warnings.push('menu')
  if (photos.error) warnings.push('photos')
  if (directoryRow?.error) warnings.push('listing details')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const gallery: DetailPhoto[] = []
  for (const photo of photos.data ?? []) {
    const url = messPhotoPublicUrl(supabaseUrl, photo.storage_path)
    if (url) gallery.push({ id: photo.id, kind: photo.kind, caption: photo.caption, url })
  }

  const dishLibrary: DishLibraryEntry[] = []
  for (const dish of dishes.data ?? []) {
    const url = messPhotoPublicUrl(supabaseUrl, dish.image_path)
    if (url) dishLibrary.push({ key: dish.dish_key, url })
  }

  const ratingRow = rating.data?.[0]
  const listing = directoryRow?.data ?? null
  const directory: DirectoryInfo | null = listing
    ? {
        googleRating: formatListedRating(listing.listed_rating, listing.listed_review_count),
        phones: parseDirectoryPhones(listing.phone),
        foodDetails: usefulDirectoryText(listing.food_details),
        timings: usefulDirectoryText(listing.timings),
        menuDetails: usefulDirectoryText(listing.menu_details),
        pricingDetails: usefulDirectoryText(listing.pricing_details),
      }
    : null

  return {
    state: 'found',
    warnings,
    detail: {
      id: mess.id,
      name: mess.name,
      description: mess.description,
      status: mess.status ?? 'approved',
      foodType: mess.food_type,
      coverImageUrl: mess.cover_image_url,
      pricingNote: mess.pricing_note,
      deliveryRadiusKm: mess.delivery_radius_km,
      addressLine: mess.address_line,
      location: mess.location,
      city: mess.city,
      state: mess.state,
      postalCode: mess.postal_code,
      latitude: mess.latitude,
      longitude: mess.longitude,
      locationPrecision:
        mess.location_precision === 'exact' || mess.location_precision === 'approximate' ? mess.location_precision : null,
      directory,
      adminManaged: mess.admin_managed === true,
      averageRating: ratingRow ? Number(ratingRow.average_rating) : null,
      reviewCount: ratingRow ? Number(ratingRow.review_count) : 0,
      plans: (plans.data ?? []).map((plan) => ({
        id: plan.id,
        name: plan.name,
        entitledMeals: plan.entitled_meals,
        mealTypes: plan.meal_types,
        billingMode: plan.billing_mode,
        priceMinor: plan.price_minor,
        currencyCode: plan.currency_code,
      })),
      mealSettings: settings.data ?? [],
      menu: menu.data ?? [],
      gallery,
      dishLibrary,
      payment: { upiId: mess.upi_id, phoneNumber: mess.phone_number, qrCodeUrl: mess.qr_code_url },
    },
  }
}
