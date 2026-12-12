import { MessDiscovery, type DiscoveryMess, type DiscoveryPlan, type StudentSubscriptionOverview } from '@/components/discovery/mess-discovery'
import {
  type WeeklyMealDay,
  type WeeklyMealSlot,
} from '@/components/student-dashboard/student-meal-ledger'
import {
  calculateSubscriptionLedgerSummary,
  type MealType,
} from '@/lib/ledger/subscription'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Tables } from '@/types/database'

type MessRow = Pick<
  Tables<'messes'>,
  'id' | 'name' | 'description' | 'location' | 'address_line' | 'city' | 'state' |
  'food_type' | 'cover_image_url' | 'created_at' | 'upi_id' | 'phone_number' | 'qr_code_url'
>
type ActivePlanPrice = Pick<
  Tables<'mess_plans'>,
  'id' | 'mess_id' | 'name' | 'entitled_meals' | 'meal_types' |
  'billing_mode' | 'price_minor' | 'currency_code'
>
type ActiveSubscription = Pick<
  Tables<'subscriptions'>,
  'id' | 'plan_name' | 'start_date' | 'entitled_meals' | 'meal_types' |
  'price_minor' | 'currency_code' | 'mess_id'
>
type LedgerEvent = Pick<
  Tables<'meal_ledger_events'>,
  'event_no' | 'id' | 'subscription_id' | 'meal_date' | 'meal_type' |
  'event_type' | 'related_event_id'
>
type MealSetting = Pick<
  Tables<'mess_meal_settings'>,
  'meal_type' | 'available_days' | 'is_available' | 'cutoff_time'
>
type MessDetails = Pick<Tables<'messes'>, 'name' | 'address_line' | 'location' | 'city' | 'state'>
type ProfileSummary = Pick<Tables<'profiles'>, 'full_name'>
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

function getIstDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value
  if (!year || !month || !day) throw new Error('Could not determine the current India service date.')
  return year + '-' + month + '-' + day
}

function addDays(isoDate: string, amount: number): string {
  const parts = isoDate.split('-').map(Number)
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + amount))
    .toISOString()
    .slice(0, 10)
}

function isoWeekday(isoDate: string): number {
  const parts = isoDate.split('-').map(Number)
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()
  return day === 0 ? 7 : day
}

function formatDate(isoDate: string, options: Intl.DateTimeFormatOptions): string {
  const parts = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)))
}

function isMealType(value: string): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner'
}

function mealLabel(mealType: MealType): string {
  if (mealType === 'breakfast') return 'Breakfast'
  if (mealType === 'lunch') return 'Lunch'
  return 'Dinner'
}

async function fetchLedgerEvents(
  supabase: ServerSupabaseClient,
  subscriptionId: string
): Promise<{ events: LedgerEvent[]; error: boolean }> {
  const allEvents: LedgerEvent[] = []
  const pageSize = 1000
  const maximumRows = 20000

  for (let offset = 0; offset < maximumRows; offset += pageSize) {
    const { data, error } = await supabase
      .from('meal_ledger_events')
      .select('event_no, id, subscription_id, meal_date, meal_type, event_type, related_event_id')
      .eq('subscription_id', subscriptionId)
      .order('event_no', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) return { events: [], error: true }

    const batch = (data ?? []) as LedgerEvent[]
    allEvents.push(...batch)
    if (batch.length < pageSize) return { events: allEvents, error: false }
  }

  // Refuse to present an incomplete ledger as a valid balance or end-date projection.
  return { events: [], error: true }
}

function buildCurrentWeek(
  subscriptionId: string,
  selectedMeals: MealType[],
  settings: MealSetting[],
  events: LedgerEvent[],
  asOfDate: string
): WeeklyMealDay[] {
  const settingByMeal: Record<string, MealSetting> = {}
  settings.forEach((setting) => {
    settingByMeal[setting.meal_type] = setting
  })

  const scheduledBySlot: Record<string, LedgerEvent> = {}
  const latestEventByScheduledId: Record<string, LedgerEvent> = {}
  events.forEach((event) => {
    if (event.event_type === 'SCHEDULED') {
      scheduledBySlot[event.meal_date + '|' + event.meal_type] = event
    }
  })
  events.forEach((event) => {
    if (event.related_event_id) latestEventByScheduledId[event.related_event_id] = event
  })

  const monday = addDays(asOfDate, 1 - isoWeekday(asOfDate))
  const days: WeeklyMealDay[] = []

  for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
    const date = addDays(monday, dayOffset)
    const dayOfWeek = isoWeekday(date)
    const slots: WeeklyMealSlot[] = selectedMeals.map((mealType) => {
      const setting = settingByMeal[mealType]
      const scheduled = scheduledBySlot[date + '|' + mealType]
      const latest = scheduled ? latestEventByScheduledId[scheduled.id] : undefined

      let status: WeeklyMealSlot['status'] = 'awaiting_schedule'
      if (setting && (!setting.is_available || !setting.available_days.includes(dayOfWeek))) {
        status = 'no_service'
      } else if (scheduled) {
        status = 'scheduled'
        if (latest?.event_type === 'STUDENT_PAUSED') status = 'paused'
        else if (latest?.event_type === 'OWNER_MARKED_SERVED') status = 'served'
        else if (latest?.event_type === 'OWNER_MARKED_NOT_SERVED') status = 'not_served'
        else if (latest?.event_type === 'DISPUTE_OPENED') status = 'disputed'
        else if (latest?.event_type === 'DISPUTE_ADJUSTMENT') status = 'finalized'
      }

      return {
        key: date + '|' + mealType,
        subscriptionId,
        mealDate: date,
        mealType,
        mealLabel: mealLabel(mealType),
        status,
        cutoffTime: setting?.cutoff_time ?? null,
        canToggle:
          Boolean(scheduled) &&
          (status === 'scheduled' || status === 'paused') &&
          date >= asOfDate,
      }
    })

    days.push({
      key: date,
      date,
      label: formatDate(date, { weekday: 'long', day: 'numeric', month: 'short' }),
      slots,
    })
  }

  return days
}

export default async function StudentDashboardPage() {
  const user = await requireRole('student')
  const supabase = await createClient()
  const asOfDate = getIstDate()

  const [profileResult, messResult, subscriptionResult] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase
      .from('messes')
      .select('id, name, description, location, address_line, city, state, food_type, cover_image_url, created_at, upi_id, phone_number, qr_code_url')
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase
      .from('subscriptions')
      .select('id, plan_name, start_date, entitled_meals, meal_types, price_minor, currency_code, mess_id')
      .eq('student_id', user.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const profile = profileResult.data as ProfileSummary | null
  const activeSubscription = subscriptionResult.data as ActiveSubscription | null
  let subscriptionOverview: StudentSubscriptionOverview | null = null
  let weekDays: WeeklyMealDay[] = []
  let ledgerLoadError = false

  if (activeSubscription) {
    const [messDetailsResult, ledgerResult, settingsResult] = await Promise.all([
      supabase
        .from('messes')
        .select('name, address_line, location, city, state')
        .eq('id', activeSubscription.mess_id)
        .maybeSingle(),
      fetchLedgerEvents(supabase, activeSubscription.id),
      supabase
        .from('mess_meal_settings')
        .select('meal_type, available_days, is_available, cutoff_time')
        .eq('mess_id', activeSubscription.mess_id),
    ])

    ledgerLoadError = Boolean(ledgerResult.error || settingsResult.error)
    const events = ledgerResult.events
    const settings = (settingsResult.data ?? []) as MealSetting[]
    const recognisedMeals = (activeSubscription.meal_types ?? []).filter(isMealType)
    const mealTypes = recognisedMeals.filter(
      (mealType, index, values) => values.indexOf(mealType) === index
    )

    const summary = ledgerLoadError
      ? {
          consumedMeals: 0,
          pausedMeals: 0,
          remainingMeals: null,
          endDate: null,
          projectionAvailable: false,
        }
      : calculateSubscriptionLedgerSummary({
          subscription: activeSubscription,
          events,
          settings,
          asOfDate,
        })

    const messDetails = messDetailsResult.data as MessDetails | null
    const locationParts = [
      messDetails?.address_line ?? messDetails?.location,
      messDetails?.city,
      messDetails?.state,
    ].filter((part): part is string => Boolean(part && part.trim()))

    subscriptionOverview = {
      planName: activeSubscription.plan_name,
      messName: messDetails?.name ?? 'Mess details unavailable',
      messLocation: locationParts.length > 0 ? locationParts.join(', ') : null,
      startDate: activeSubscription.start_date,
      entitledMeals: activeSubscription.entitled_meals,
      mealTypes: activeSubscription.meal_types ?? [],
      priceMinor: activeSubscription.price_minor,
      currencyCode: activeSubscription.currency_code,
      summary,
    }

    weekDays = buildCurrentWeek(activeSubscription.id, mealTypes, settings, events, asOfDate)
  }

  const messRows = (messResult.data ?? []) as MessRow[]
  const messIds = messRows.map((mess) => mess.id)
  const { data: planData, error: planError } =
    messIds.length > 0
      ? await supabase
          .from('mess_plans')
          .select('id, mess_id, name, entitled_meals, meal_types, billing_mode, price_minor, currency_code')
          .in('mess_id', messIds)
          .eq('is_active', true)
          .eq('currency_code', 'INR')
      : { data: [] as ActivePlanPrice[], error: null }

  const plans = (planData ?? []) as ActivePlanPrice[]
  const plansByMess = new Map<string, DiscoveryPlan[]>()
  const startingPrices = new Map<string, number>()

  for (const plan of plans) {
    const messPlans = plansByMess.get(plan.mess_id) ?? []
    messPlans.push({
      id: plan.id,
      name: plan.name,
      entitledMeals: plan.entitled_meals,
      mealTypes: plan.meal_types,
      billingMode: plan.billing_mode,
      priceMinor: plan.price_minor,
      currencyCode: plan.currency_code,
    })
    plansByMess.set(plan.mess_id, messPlans)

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
    plans: plansByMess.get(mess.id) ?? [],
    upiId: mess.upi_id,
    phoneNumber: mess.phone_number,
    qrCodeUrl: mess.qr_code_url,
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
      loadError={Boolean(messResult.error)}
      planWarning={Boolean(planError)}
      studentName={profile?.full_name ?? null}
      subscription={subscriptionOverview}
      subscriptionLoadError={Boolean(subscriptionResult.error)}
      weekDays={weekDays}
      ledgerLoadError={ledgerLoadError}
    />
  )
}
