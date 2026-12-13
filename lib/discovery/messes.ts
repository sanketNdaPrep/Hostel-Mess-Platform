import type { DiscoveryMess } from '@/components/discovery/mess-discovery'
import type { Tables } from '@/types/database'
import { createClient } from '@/utils/supabase/server'

const PAGE_SIZE = 5

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>
type MessRow = Pick<
  Tables<'messes'>,
  | 'id'
  | 'name'
  | 'description'
  | 'location'
  | 'address_line'
  | 'city'
  | 'state'
  | 'food_type'
  | 'cover_image_url'
  | 'created_at'
  | 'upi_id'
  | 'phone_number'
  | 'qr_code_url'
>
type PlanRow = Pick<
  Tables<'mess_plans'>,
  | 'id'
  | 'mess_id'
  | 'name'
  | 'entitled_meals'
  | 'meal_types'
  | 'billing_mode'
  | 'price_minor'
  | 'currency_code'
>

export type ApprovedMessesPageResult =
  | {
      success: true
      messes: DiscoveryMess[]
      maxPriceInr: number | null
      hasMore: boolean
      planWarning: boolean
    }
  | { success: false; message: string }

export async function fetchApprovedMessesPage(
  supabase: ServerSupabaseClient,
  offset: number
): Promise<ApprovedMessesPageResult> {
  const { data, error, count } = await supabase
    .from('messes')
    .select(
      'id, name, description, location, address_line, city, state, food_type, cover_image_url, created_at, upi_id, phone_number, qr_code_url',
      { count: 'exact' }
    )
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(offset, offset + PAGE_SIZE - 1)

  if (error) {
    return { success: false, message: 'Approved mess listings could not be loaded. Please try again.' }
  }

  const rows = (data ?? []) as MessRow[]
  const messIds = rows.map((mess) => mess.id)
  const { data: planData, error: planError } = messIds.length > 0
    ? await supabase
        .from('mess_plans')
        .select('id, mess_id, name, entitled_meals, meal_types, billing_mode, price_minor, currency_code')
        .in('mess_id', messIds)
        .eq('is_active', true)
        .eq('currency_code', 'INR')
    : { data: [], error: null }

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

    const currentPrice = startingPrices.get(plan.mess_id)
    if (currentPrice === undefined || plan.price_minor < currentPrice) {
      startingPrices.set(plan.mess_id, plan.price_minor)
    }
  }

  const messes: DiscoveryMess[] = rows.map((mess) => ({
    id: mess.id,
    name: mess.name,
    description: mess.description,
    location: mess.address_line ?? mess.location,
    city: mess.city,
    state: mess.state,
    foodType:
      mess.food_type === 'veg' || mess.food_type === 'non_veg' || mess.food_type === 'both'
        ? mess.food_type
        : null,
    coverImageUrl: mess.cover_image_url,
    startingPriceMinor: startingPrices.get(mess.id) ?? null,
    plans: plansByMess.get(mess.id) ?? [],
    upiId: mess.upi_id,
    phoneNumber: mess.phone_number,
    qrCodeUrl: mess.qr_code_url,
    distanceKm: null,
  }))

  const prices = messes
    .map((mess) => mess.startingPriceMinor)
    .filter((price): price is number => price !== null)
  const maxPriceInr = prices.length > 0 ? Math.ceil(Math.max(...prices) / 100) : null

  return {
    success: true,
    messes,
    maxPriceInr,
    hasMore: offset + rows.length < (count ?? offset + rows.length),
    planWarning: Boolean(planError),
  }
}
