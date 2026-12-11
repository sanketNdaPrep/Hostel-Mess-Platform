import { MessDiscovery, type DiscoveryMess } from '@/components/discovery/mess-discovery'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Tables } from '@/types/database'

type MessRow = Pick<
  Tables<'messes'>,
  'id' | 'name' | 'description' | 'location' | 'address_line' | 'city' | 'state' |
  'food_type' | 'cover_image_url' | 'created_at'
>

type ActivePlanPrice = Pick<Tables<'mess_plans'>, 'mess_id' | 'price_minor'>

export default async function StudentDashboardPage() {
  await requireRole('student')
  const supabase = await createClient()

  const { data: messData, error: messError } = await supabase
    .from('messes')
    .select('id, name, description, location, address_line, city, state, food_type, cover_image_url, created_at')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })

  if (messError) {
    return <MessDiscovery messes={[]} maxPriceInr={null} loadError />
  }

  // Keep the query boundary explicit against the generated database row type.
  const messRows = (messData ?? []) as MessRow[]
  const messIds = messRows.map((mess) => mess.id)
  const { data: planData, error: planError } =
    messIds.length > 0
      ? await supabase
          .from('mess_plans')
          .select('mess_id, price_minor')
          .in('mess_id', messIds)
          .eq('is_active', true)
          .eq('currency_code', 'INR')
      : { data: [] as ActivePlanPrice[], error: null }

  const plans = (planData ?? []) as ActivePlanPrice[]
  const startingPrices = new Map<string, number>()
  for (const plan of plans) {
    const current = startingPrices.get(plan.mess_id)
    if (current === undefined || plan.price_minor < current) {
      startingPrices.set(plan.mess_id, plan.price_minor)
    }
  }

  const messes: DiscoveryMess[] = messRows.map((mess) => ({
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
  }))

  const listedPrices = messes
    .map((mess) => mess.startingPriceMinor)
    .filter((price): price is number => price !== null)
  const maxPriceInr =
    listedPrices.length > 0 ? Math.ceil(Math.max(...listedPrices) / 100) : null

  return (
    <MessDiscovery
      messes={messes}
      maxPriceInr={maxPriceInr}
      planWarning={Boolean(planError)}
    />
  )
}
