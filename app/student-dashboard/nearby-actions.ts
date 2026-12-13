"use server"

import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Database } from '@/types/database'
import type { DiscoveryMess } from '@/components/discovery/mess-discovery'
import { fetchApprovedMessesPage } from '@/lib/discovery/messes'

const nearbyRequestSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(1).max(50),
})

type NearbyMessRow = {
  id: string
  name: string
  description: string | null
  location: string | null
  address_line: string | null
  city: string | null
  state: string | null
  food_type: string | null
  cover_image_url: string | null
  created_at: string
  upi_id: string | null
  phone_number: string | null
  qr_code_url: string | null
  distance_km: number
}

type NearbyMessesArgs = Database['public']['Functions']['nearby_messes']['Args']
type NearbyMessesRpcResponse = {
  data: NearbyMessRow[] | null
  error: { message: string } | null
}
type NearbyMessesRpc = (
  functionName: 'nearby_messes',
  args: NearbyMessesArgs
) => Promise<NearbyMessesRpcResponse>

export type NearbyMessesActionResult =
  | { success: true; messes: DiscoveryMess[]; maxPriceInr: number | null; planWarning: boolean }
  | { success: false; message: string }

const approvedPageRequestSchema = z.number().int().nonnegative().max(10000)

export async function loadMoreApprovedMessesForDashboard(
  offset: number
): Promise<Awaited<ReturnType<typeof fetchApprovedMessesPage>>> {
  await requireRole('student')
  const parsedOffset = approvedPageRequestSchema.safeParse(offset)
  if (!parsedOffset.success) {
    return { success: false, message: 'The requested listing page is invalid. Please refresh and try again.' }
  }

  const supabase = await createClient()
  return fetchApprovedMessesPage(supabase, parsedOffset.data)
}

export async function loadNearbyMessesForDashboard(
  input: { lat: number; lng: number; radiusKm: number }
): Promise<NearbyMessesActionResult> {
  await requireRole('student')
  const parsed = nearbyRequestSchema.safeParse(input)
  if (!parsed.success) return { success: false, message: 'Your location could not be validated. Please try again.' }

  const supabase = await createClient()
  const nearbyRpc = supabase.rpc.bind(supabase) as unknown as NearbyMessesRpc
  const { data: nearbyRows, error } = await nearbyRpc('nearby_messes', {
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    radius: parsed.data.radiusKm,
  })

  if (error) {
    return { success: false, message: 'Nearby messes could not be loaded. Please try again.' }
  }

  const rows = nearbyRows ?? []
  const messIds = rows.map((mess) => mess.id)
  const [{ data: planData, error: planError }, { data: ratingData }] = await Promise.all([
    messIds.length > 0
      ? supabase
          .from('mess_plans')
          .select('id, mess_id, name, entitled_meals, meal_types, billing_mode, price_minor, currency_code')
          .in('mess_id', messIds)
          .eq('is_active', true)
          .eq('currency_code', 'INR')
      : Promise.resolve({ data: [], error: null }),
    messIds.length > 0
      ? supabase.rpc('get_mess_rating_summary', { p_mess_ids: messIds })
      : Promise.resolve({ data: [], error: null }),
  ])
  const ratingsByMess = new Map((ratingData ?? []).map((rating) => [rating.mess_id, rating]))

  type PlanRow = {
    id: string
    mess_id: string
    name: string
    entitled_meals: number
    meal_types: string[]
    billing_mode: string
    price_minor: number
    currency_code: string
  }
  const plansByMess = new Map<string, DiscoveryMess['plans']>()
  const startingPrices = new Map<string, number>()
  for (const plan of (planData ?? []) as PlanRow[]) {
    const plans = plansByMess.get(plan.mess_id) ?? []
    plans.push({
      id: plan.id,
      name: plan.name,
      entitledMeals: plan.entitled_meals,
      mealTypes: plan.meal_types,
      billingMode: plan.billing_mode,
      priceMinor: plan.price_minor,
      currencyCode: plan.currency_code,
    })
    plansByMess.set(plan.mess_id, plans)
    const current = startingPrices.get(plan.mess_id)
    if (current === undefined || plan.price_minor < current) startingPrices.set(plan.mess_id, plan.price_minor)
  }

  const messes: DiscoveryMess[] = rows.map((mess) => ({
    id: mess.id,
    name: mess.name,
    description: mess.description,
    location: mess.address_line ?? mess.location,
    city: mess.city,
    state: mess.state,
    foodType: mess.food_type === 'veg' || mess.food_type === 'non_veg' || mess.food_type === 'both' ? mess.food_type : null,
    coverImageUrl: mess.cover_image_url,
    startingPriceMinor: startingPrices.get(mess.id) ?? null,
    plans: plansByMess.get(mess.id) ?? [],
    upiId: mess.upi_id,
    phoneNumber: mess.phone_number,
    qrCodeUrl: mess.qr_code_url,
    distanceKm: mess.distance_km,
    averageRating: ratingsByMess.get(mess.id)?.average_rating ?? null,
    reviewCount: ratingsByMess.get(mess.id)?.review_count ?? 0,
  }))
  const prices = messes.map((mess) => mess.startingPriceMinor).filter((price): price is number => price !== null)
  const maxPriceInr = prices.length > 0 ? Math.ceil(Math.max(...prices) / 100) : null

  return { success: true, messes, maxPriceInr, planWarning: Boolean(planError) }
}
