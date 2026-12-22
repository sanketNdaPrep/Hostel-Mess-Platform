import type { Metadata } from 'next'
import { PRIVATE_PAGE_METADATA } from '@/lib/site'
import Link from 'next/link'
import { MessDiscovery, type StudentSubscriptionOverview } from '@/components/discovery/mess-discovery'
import {
  type PendingSubscriptionNotice,
  type WeeklyMealDay,
  type WeeklyMealSlot,
} from '@/components/student-dashboard/student-meal-ledger'
import {
  calculateSubscriptionLedgerSummary,
  type MealType,
} from '@/lib/ledger/subscription'
import { addDaysToIstDate, getIstDate } from '@/lib/ledger/ist'
import { buildLedgerHistory, type LedgerHistoryItem } from '@/lib/ledger/history'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Tables } from '@/types/database'
import { fetchApprovedMessesPage } from '@/lib/discovery/messes'
import { CompletedSubscriptionReviews, type ReviewableSubscription } from '@/components/student-dashboard/completed-subscription-reviews'
import { RejectedPaymentNotice, type RejectedSubscriptionNotice } from '@/components/student-dashboard/rejected-payment-notice'
import { PushNotificationOptIn } from '@/components/student-dashboard/push-notification-opt-in'

type ActiveSubscription = Pick<
  Tables<'subscriptions'>,
  'id' | 'plan_name' | 'start_date' | 'entitled_meals' | 'meal_types' |
  'price_minor' | 'currency_code' | 'mess_id'
>
type PendingSubscription = Pick<
  Tables<'subscriptions'>,
  'id' | 'plan_name' | 'start_date' | 'entitled_meals' | 'meal_types' |
  'price_minor' | 'currency_code' | 'mess_id'
>
type RejectedSubscription = Pick<Tables<'subscriptions'>, 'id' | 'mess_id' | 'plan_name' | 'rejection_reason'>
/** A declined request stays visible on the dashboard for this many days. */
const REJECTED_NOTICE_DAYS = 14
/** How many recent ledger entries the history list shows. */
const HISTORY_ROWS = 12
type CompletedSubscription = Pick<Tables<'subscriptions'>, 'id' | 'mess_id' | 'plan_name' | 'start_date'>
type LedgerEvent = Pick<
  Tables<'meal_ledger_events'>,
  'event_no' | 'id' | 'subscription_id' | 'meal_date' | 'meal_type' |
  'event_type' | 'related_event_id' | 'created_at'
>
type MealSetting = Pick<
  Tables<'mess_meal_settings'>,
  'meal_type' | 'available_days' | 'is_available' | 'cutoff_time'
>
type MessDetails = Pick<Tables<'messes'>, 'name' | 'address_line' | 'location' | 'city' | 'state'>
type ProfileSummary = Pick<Tables<'profiles'>, 'full_name'>
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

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
      .select('event_no, id, subscription_id, meal_date, meal_type, event_type, related_event_id, created_at')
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
        else if (latest?.event_type === 'DISPUTE_ADJUSTMENT') status = 'credited'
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

export const metadata: Metadata = { title: 'Student dashboard', ...PRIVATE_PAGE_METADATA }

export default async function StudentDashboardPage() {
  const user = await requireRole('student')
  const supabase = await createClient()
  const asOfDate = getIstDate()

  const rejectedSince = addDaysToIstDate(asOfDate, -REJECTED_NOTICE_DAYS)

  const [profileResult, subscriptionResult, pendingSubscriptionResult, rejectedSubscriptionResult, discoveryResult, completedSubscriptionResult] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('id, plan_name, start_date, entitled_meals, meal_types, price_minor, currency_code, mess_id')
      .eq('student_id', user.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('id, plan_name, start_date, entitled_meals, meal_types, price_minor, currency_code, mess_id')
      .eq('student_id', user.id)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('id, mess_id, plan_name, rejection_reason')
      .eq('student_id', user.id)
      .eq('status', 'rejected')
      .gte('updated_at', rejectedSince)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    fetchApprovedMessesPage(supabase, 0),
    supabase
      .from('subscriptions')
      .select('id, mess_id, plan_name, start_date')
      .eq('student_id', user.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  const profile = profileResult.data as ProfileSummary | null
  const activeSubscription = subscriptionResult.data as ActiveSubscription | null
  const pendingSubscription = pendingSubscriptionResult.data as PendingSubscription | null
  let pendingSubscriptionNotice: PendingSubscriptionNotice | null = null
  if (pendingSubscription) {
    const pendingMessResult = await supabase
      .from('messes')
      .select('name')
      .eq('id', pendingSubscription.mess_id)
      .maybeSingle()
    if (pendingMessResult.data) {
      pendingSubscriptionNotice = {
        id: pendingSubscription.id,
        messName: pendingMessResult.data.name,
        planName: pendingSubscription.plan_name,
        startDate: pendingSubscription.start_date,
        entitledMeals: pendingSubscription.entitled_meals,
        mealTypes: pendingSubscription.meal_types ?? [],
        priceMinor: pendingSubscription.price_minor,
        currencyCode: pendingSubscription.currency_code,
      }
    }
  }
  const rejectedSubscription = rejectedSubscriptionResult.data as RejectedSubscription | null
  let rejectedNotice: RejectedSubscriptionNotice | null = null
  if (rejectedSubscription && !activeSubscription && !pendingSubscription) {
    const rejectedMessResult = await supabase
      .from('messes')
      .select('name')
      .eq('id', rejectedSubscription.mess_id)
      .maybeSingle()
    if (rejectedMessResult.data) {
      rejectedNotice = {
        messId: rejectedSubscription.mess_id,
        messName: rejectedMessResult.data.name,
        planName: rejectedSubscription.plan_name,
        reason: rejectedSubscription.rejection_reason,
      }
    }
  }
  const completedSubscriptions = (completedSubscriptionResult.data ?? []) as CompletedSubscription[]
  const completedMessIds = Array.from(new Set(completedSubscriptions.map((subscription) => subscription.mess_id)))
  const [completedMessesResult, existingReviewsResult] = completedMessIds.length > 0
    ? await Promise.all([
        supabase.from('messes').select('id, name').in('id', completedMessIds),
        supabase.from('reviews').select('mess_id, rating').eq('student_id', user.id).in('mess_id', completedMessIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }]

  const completedMessNames = new Map((completedMessesResult.data ?? []).map((mess) => [mess.id, mess.name]))
  const existingReviewRatings = new Map((existingReviewsResult.data ?? []).map((review) => [review.mess_id, review.rating]))
  const reviewableSubscriptions: ReviewableSubscription[] = completedSubscriptions
    .filter((subscription) => completedMessNames.has(subscription.mess_id))
    .map((subscription) => ({
      id: subscription.id,
      messId: subscription.mess_id,
      messName: completedMessNames.get(subscription.mess_id) ?? 'Mess',
      planName: subscription.plan_name,
      startDate: subscription.start_date,
      reviewedRating: existingReviewRatings.get(subscription.mess_id) ?? null,
    }))

  let subscriptionOverview: StudentSubscriptionOverview | null = null
  let weekDays: WeeklyMealDay[] = []
  let history: LedgerHistoryItem[] = []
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
    history = ledgerLoadError ? [] : buildLedgerHistory(events, HISTORY_ROWS)
  }

  return (
    <MessDiscovery
      notices={
        <>
          {rejectedNotice ? <RejectedPaymentNotice notice={rejectedNotice} /> : null}
          <PushNotificationOptIn />
          <CompletedSubscriptionReviews subscriptions={reviewableSubscriptions} />
        </>
      }
      footer={
        <div className="flex flex-col gap-3 rounded-3xl border border-leaf-200 bg-leaf-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <p className="text-sm font-bold text-ink-900">Run a mess or tiffin service?</p>
            <p className="mt-1 text-xs leading-5 text-ink-700">Apply to list your service and manage it on the platform.</p>
          </div>
          <Link href="/apply-owner" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-leaf-700 px-4 py-2 text-sm font-semibold text-white no-underline transition-colors hover:bg-leaf-800">
            Want to list your mess? Apply here
          </Link>
        </div>
      }
      messes={discoveryResult.success ? discoveryResult.messes : []}
      maxPriceInr={discoveryResult.success ? discoveryResult.maxPriceInr : null}
      initialHasMore={discoveryResult.success ? discoveryResult.hasMore : false}
      loadError={!discoveryResult.success}
      planWarning={discoveryResult.success ? discoveryResult.planWarning : false}
      studentName={profile?.full_name ?? null}
      subscription={subscriptionOverview}
      pendingSubscription={pendingSubscriptionNotice}
      subscriptionLoadError={Boolean(subscriptionResult.error || pendingSubscriptionResult.error)}
      weekDays={weekDays}
      ledgerLoadError={ledgerLoadError}
      today={asOfDate}
      history={history}
    />
  )
}
