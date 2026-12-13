import {
  OwnerOperationsDashboard,
  type OwnerMessCard,
  type OwnerMealStudent,
  type OwnerNextMeal,
} from '@/app/owner-dashboard/owner-operations'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Tables } from '@/types/database'

type OwnedMess = Pick<Tables<'messes'>, 'id' | 'name' | 'address_line' | 'location' | 'city' | 'state' | 'status' | 'upi_id' | 'phone_number' | 'qr_code_url' | 'latitude' | 'longitude'>
type ActiveSubscription = Pick<Tables<'subscriptions'>, 'id' | 'student_id' | 'plan_name'>
type PendingSubscription = Pick<Tables<'subscriptions'>, 'id' | 'student_id' | 'plan_id' | 'plan_name' | 'created_at' | 'price_minor' | 'currency_code'>
type PendingPayment = { id: string; studentId: string; planId: string | null; studentName: string; planName: string; requestedAt: string; priceMinor: number | null; currencyCode: string | null }
type MealSetting = Pick<Tables<'mess_meal_settings'>, 'meal_type' | 'available_days' | 'is_available' | 'service_start_time' | 'service_end_time'>
type LedgerEvent = Pick<Tables<'meal_ledger_events'>, 'event_no' | 'id' | 'subscription_id' | 'meal_date' | 'meal_type' | 'event_type' | 'related_event_id'>
type StudentProfile = Pick<Tables<'profiles'>, 'id' | 'full_name'>
type OwnerProfile = Pick<Tables<'profiles'>, 'full_name'>
type IstNow = { date: string; time: string }

function getIstNow(): IstNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date())
  const value = (key: string) => parts.find((part) => part.type === key)?.value
  const year = value('year')
  const month = value('month')
  const day = value('day')
  const hour = value('hour')
  const minute = value('minute')
  const second = value('second')
  if (!year || !month || !day || !hour || !minute || !second) throw new Error('Could not determine current IST service time.')
  return { date: year + '-' + month + '-' + day, time: hour + ':' + minute + ':' + second }
}

function addDays(isoDate: string, amount: number): string {
  const parts = isoDate.split('-').map(Number)
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + amount)).toISOString().slice(0, 10)
}
function isoWeekday(isoDate: string): number {
  const parts = isoDate.split('-').map(Number)
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()
  return day === 0 ? 7 : day
}
function normalizeTime(value: string): string { return value.slice(0, 8).padEnd(8, '0') }
function formatDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)))
}
function formatTime(value: string): string {
  const parts = value.split(':').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
  }).format(new Date(Date.UTC(1970, 0, 1, parts[0], parts[1] ?? 0, parts[2] ?? 0)))
}
function mealLabel(value: string): string {
  if (value === 'breakfast') return 'Breakfast'
  if (value === 'lunch') return 'Lunch'
  return 'Dinner'
}

type NextMealCandidate = { mealType: 'breakfast' | 'lunch' | 'dinner'; date: string; time: string }

function findNextMeal(settings: MealSetting[], now: IstNow): {
  candidate: NextMealCandidate | null
  mealTimeMissing: boolean
} {
  const candidates: NextMealCandidate[] = []
  let availableWithoutTime = false
  for (let offset = 0; offset <= 7; offset += 1) {
    const date = addDays(now.date, offset)
    const weekday = isoWeekday(date)
    for (const setting of settings) {
      if (!setting.is_available || !setting.available_days.includes(weekday)) continue
      if (!setting.service_start_time) { availableWithoutTime = true; continue }
      const start = normalizeTime(setting.service_start_time)
      const end = setting.service_end_time ? normalizeTime(setting.service_end_time) : null
      if (offset === 0 && start < now.time && (!end || end <= now.time)) continue
      if (setting.meal_type === 'breakfast' || setting.meal_type === 'lunch' || setting.meal_type === 'dinner') {
        candidates.push({ mealType: setting.meal_type, date, time: start })
      }
    }
    if (candidates.length > 0) break
  }
  candidates.sort((a, b) => a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date))
  return { candidate: candidates[0] ?? null, mealTimeMissing: !candidates[0] && availableWithoutTime }
}

async function fetchMealEvents(
  supabase: Awaited<ReturnType<typeof createClient>>,
  subscriptionIds: string[],
  mealDate: string,
  mealType: string
): Promise<{ events: LedgerEvent[]; error: boolean }> {
  const events: LedgerEvent[] = []
  const pageSize = 1000
  const maxRows = 10000
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await supabase
      .from('meal_ledger_events')
      .select('event_no, id, subscription_id, meal_date, meal_type, event_type, related_event_id')
      .in('subscription_id', subscriptionIds)
      .eq('meal_date', mealDate)
      .eq('meal_type', mealType)
      .order('event_no', { ascending: true })
      .range(offset, offset + pageSize - 1)
    if (error) return { events: [], error: true }
    const rows = (data ?? []) as LedgerEvent[]
    events.push(...rows)
    if (rows.length < pageSize) return { events, error: false }
  }
  return { events: [], error: true }
}

function emptyNextMeal(candidate: NextMealCandidate): OwnerNextMeal {
  return {
    mealType: candidate.mealType, mealLabel: mealLabel(candidate.mealType),
    date: candidate.date, dateLabel: formatDate(candidate.date), timeLabel: formatTime(candidate.time),
    activeHeadcount: 0, pausedHeadcount: 0, scheduledCount: 0, scheduleGenerated: false, students: [],
  }
}

async function buildMessCard(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mess: OwnedMess,
  now: IstNow
): Promise<OwnerMessCard> {
  const [settingsResult, subscriptionsResult, pendingSubscriptionsResult] = await Promise.all([
    supabase.from('mess_meal_settings')
      .select('meal_type, available_days, is_available, service_start_time, service_end_time')
      .eq('mess_id', mess.id),
    supabase.from('subscriptions').select('id, student_id, plan_name')
      .eq('mess_id', mess.id).eq('status', 'active').order('created_at', { ascending: false }),
    supabase.from('subscriptions')
      .select('id, student_id, plan_id, plan_name, created_at, price_minor, currency_code')
      .eq('mess_id', mess.id).eq('status', 'pending').order('created_at', { ascending: true }),
  ])
  const address = [mess.address_line ?? mess.location, mess.city, mess.state]
    .filter((part): part is string => Boolean(part && part.trim())).join(', ') || null

  if (settingsResult.error || subscriptionsResult.error || pendingSubscriptionsResult.error) {
    return { id: mess.id, name: mess.name, address, status: mess.status, activeSubscriptions: 0, pendingPayments: [], nextMeal: null, mealTimeMissing: false, loadError: true, upiId: mess.upi_id, phoneNumber: mess.phone_number, qrCodeUrl: mess.qr_code_url, latitude: mess.latitude, longitude: mess.longitude }
  }

  const settings = (settingsResult.data ?? []) as MealSetting[]
  const subscriptions = (subscriptionsResult.data ?? []) as ActiveSubscription[]
  const pendingSubscriptions = (pendingSubscriptionsResult.data ?? []) as PendingSubscription[]
  const pendingStudentIds = pendingSubscriptions.map((subscription) => subscription.student_id)
    .filter((id, index, ids) => ids.indexOf(id) === index)
  const pendingProfilesResult = pendingStudentIds.length > 0
    ? await supabase.from('profiles').select('id, full_name').in('id', pendingStudentIds)
    : { data: [] as StudentProfile[], error: null }
  if (pendingProfilesResult.error) {
    return { id: mess.id, name: mess.name, address, status: mess.status, activeSubscriptions: subscriptions.length, pendingPayments: [], nextMeal: null, mealTimeMissing: false, loadError: true, upiId: mess.upi_id, phoneNumber: mess.phone_number, qrCodeUrl: mess.qr_code_url, latitude: mess.latitude, longitude: mess.longitude }
  }
  const pendingNameById = new Map<string, string>()
  ;((pendingProfilesResult.data ?? []) as StudentProfile[]).forEach((profile) => {
    if (profile.full_name?.trim()) pendingNameById.set(profile.id, profile.full_name.trim())
  })
  const pendingPayments: PendingPayment[] = pendingSubscriptions.map((subscription) => ({
    id: subscription.id,
    studentId: subscription.student_id,
    planId: subscription.plan_id,
    studentName: pendingNameById.get(subscription.student_id) ?? ('Student · ' + subscription.student_id.slice(-6).toUpperCase()),
    planName: subscription.plan_name,
    requestedAt: subscription.created_at,
    priceMinor: subscription.price_minor,
    currencyCode: subscription.currency_code,
  }))
  const nextResult = findNextMeal(settings, now)
  const candidate = nextResult.candidate
  const base = {
    id: mess.id, name: mess.name, address, status: mess.status,
    activeSubscriptions: subscriptions.length,
    pendingPayments,
    upiId: mess.upi_id,
    phoneNumber: mess.phone_number,
    qrCodeUrl: mess.qr_code_url,
    latitude: mess.latitude,
    longitude: mess.longitude,
    mealTimeMissing: nextResult.mealTimeMissing,
    loadError: false,
  }
  if (!candidate) return { ...base, nextMeal: null }
  if (subscriptions.length === 0) return { ...base, nextMeal: emptyNextMeal(candidate) }

  const subscriptionById = new Map<string, ActiveSubscription>()
  subscriptions.forEach((subscription) => subscriptionById.set(subscription.id, subscription))
  const eventResult = await fetchMealEvents(supabase, subscriptions.map((s) => s.id), candidate.date, candidate.mealType)
  if (eventResult.error) return { ...base, nextMeal: null, loadError: true }

  const scheduledSlots = eventResult.events.filter((event) => event.event_type === 'SCHEDULED')
  const latestByScheduledId = new Map<string, LedgerEvent>()
  eventResult.events.forEach((event) => {
    if (event.related_event_id) latestByScheduledId.set(event.related_event_id, event)
  })
  const studentIds = scheduledSlots.map((slot) => subscriptionById.get(slot.subscription_id)?.student_id)
    .filter((id): id is string => Boolean(id))
    .filter((id, index, ids) => ids.indexOf(id) === index)

  const profilesResult = studentIds.length > 0
    ? await supabase.from('profiles').select('id, full_name').in('id', studentIds)
    : { data: [] as StudentProfile[], error: null }
  if (profilesResult.error) return { ...base, nextMeal: null, loadError: true }

  const nameById = new Map<string, string>()
  ;((profilesResult.data ?? []) as StudentProfile[]).forEach((profile) => {
    if (profile.full_name?.trim()) nameById.set(profile.id, profile.full_name.trim())
  })

  const students: OwnerMealStudent[] = scheduledSlots.map((slot) => {
    const subscription = subscriptionById.get(slot.subscription_id)
    if (!subscription) return null
    const latest = latestByScheduledId.get(slot.id)
    let status: OwnerMealStudent['status'] = 'scheduled'
    if (latest?.event_type === 'STUDENT_PAUSED') status = 'paused'
    else if (latest?.event_type === 'OWNER_MARKED_SERVED') status = 'served'
    else if (latest?.event_type === 'OWNER_MARKED_NOT_SERVED') status = 'not_served'
    else if (latest?.event_type === 'DISPUTE_OPENED') status = 'disputed'
    else if (latest?.event_type === 'DISPUTE_ADJUSTMENT') status = 'credited'
    const studentId = subscription.student_id
    return {
      key: slot.id, subscriptionId: subscription.id, mealDate: candidate.date, mealType: candidate.mealType,
      studentName: nameById.get(studentId) ?? ('Student · ' + studentId.slice(-6).toUpperCase()),
      planName: subscription.plan_name, status,
    }
  }).filter((student): student is OwnerMealStudent => student !== null)
    .sort((left, right) => left.studentName.localeCompare(right.studentName))

  const pausedHeadcount = students.filter((student) => student.status === 'paused').length
  const activeHeadcount = students.filter((student) => student.status !== 'paused').length
  const nextMeal: OwnerNextMeal = {
    ...emptyNextMeal(candidate), activeHeadcount, pausedHeadcount,
    scheduledCount: students.length, scheduleGenerated: students.length > 0, students,
  }
  return { ...base, nextMeal }
}

export default async function OwnerDashboardPage() {
  const user = await requireRole('mess_owner')
  const supabase = await createClient()
  const now = getIstNow()
  const [profileResult, messesResult] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
    supabase.from('messes')
      .select('id, name, address_line, location, city, state, status, upi_id, phone_number, qr_code_url, latitude, longitude')
      .eq('owner_id', user.id).order('created_at', { ascending: false }),
  ])
  const profile = profileResult.data as OwnerProfile | null
  if (messesResult.error) {
    return <OwnerOperationsDashboard ownerId={user.id} ownerName={profile?.full_name ?? null} messes={[]} loadError />
  }
  const ownedMesses = (messesResult.data ?? []) as OwnedMess[]
  const messes = await Promise.all(ownedMesses.map((mess) => buildMessCard(supabase, mess, now)))
  return <OwnerOperationsDashboard ownerId={user.id} ownerName={profile?.full_name ?? null} messes={messes} />
}
