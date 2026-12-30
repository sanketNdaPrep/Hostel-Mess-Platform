'use server'

import { revalidatePath } from 'next/cache'
import { getIstDate } from '@/lib/ledger/ist'
import {
  parseTrackerForm,
  TRACKER_LIMITS,
  type RawTrackerForm,
  type TrackerFormErrors,
} from '@/lib/tracker/create-form'
import { calculateTrackerSummary } from '@/lib/tracker/summary'
import type { TrackerSummary } from '@/lib/tracker/types'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'
import type { Database } from '@/types/database'

export type CreateTrackerState =
  | { status: 'idle' }
  | { status: 'error'; message: string; errors: TrackerFormErrors }
  | { status: 'created'; trackerId: string; messName: string; summary: TrackerSummary }

// The generated Args type marks nullable parameters as required non-null; the function accepts null.
type CreateTrackerArgs = Omit<Database['public']['Functions']['create_personal_tracker']['Args'], 'p_mess_id' | 'p_price_paid_minor'> & {
  p_mess_id: string | null
  p_price_paid_minor: number | null
}
type CreateTrackerRpc = (
  functionName: 'create_personal_tracker',
  args: CreateTrackerArgs
) => Promise<{ data: string | null; error: { message: string } | null }>

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}

function textList(formData: FormData, key: string): string[] {
  return formData.getAll(key).filter((value): value is string => typeof value === 'string')
}

function readForm(formData: FormData): RawTrackerForm {
  return {
    messId: text(formData, 'mess_id'),
    messName: text(formData, 'mess_name'),
    serviceType: text(formData, 'service_type'),
    meals: textList(formData, 'meals'),
    days: textList(formData, 'days'),
    startDate: text(formData, 'start_date'),
    planUnit: text(formData, 'plan_unit'),
    planQuantity: text(formData, 'plan_quantity'),
    skipsExtendPlan: text(formData, 'skips_extend_plan'),
    price: text(formData, 'price'),
  }
}

function messageForDatabaseError(message: string): string {
  if (message.includes('up to 5 messes')) return 'You can track up to 5 messes at once. End one to add another.'
  if (message.includes('start date must be within')) return 'The start date must be within the last year or the next 120 days.'
  if (message.includes('mess is not available')) return 'That mess is not available. Go back and choose it again, or add it as your own mess.'
  if (message.includes('Only students')) return 'Your student session could not be verified. Please sign in again.'
  return 'We could not save your tracker. Please try again.'
}

/**
 * Saves a private "My tiffin" tracker. It never touches the verified Meal Ledger.
 * The server decides "today" (IST), re-checks every answer, reads a linked mess's name itself,
 * and the database enforces the limits again.
 */
export async function createTrackerAction(_previous: CreateTrackerState, formData: FormData): Promise<CreateTrackerState> {
  await requireRole('student')
  const today = getIstDate()

  const parsed = parseTrackerForm(readForm(formData), today)
  if (!parsed.ok) {
    return { status: 'error', message: 'Please check the highlighted answers.', errors: parsed.errors }
  }
  const value = parsed.value

  const supabase = await createClient()

  let messName = value.messName
  if (value.messId) {
    // RLS decides which messes a student can see; the name always comes from the database.
    const { data: mess, error } = await supabase.from('messes').select('name').eq('id', value.messId).maybeSingle()
    if (error) return { status: 'error', message: 'We could not check that mess. Please try again.', errors: {} }
    if (!mess) return { status: 'error', message: 'That mess is not available. Go back and choose it again, or add it as your own mess.', errors: {} }
    messName = mess.name.trim().slice(0, TRACKER_LIMITS.nameMax)
  }

  const createRpc = supabase.rpc.bind(supabase) as unknown as CreateTrackerRpc
  const { data: trackerId, error } = await createRpc('create_personal_tracker', {
    p_mess_id: value.messId,
    p_mess_name: messName,
    p_service_type: value.serviceType,
    p_start_date: value.startDate,
    p_plan_unit: value.planUnit,
    p_plan_quantity: value.planQuantity,
    p_skips_extend_plan: value.skipsExtendPlan,
    p_price_paid_minor: value.pricePaidMinor,
    p_slots: value.slots.map((slot) => ({ weekday: slot.weekday, meal_type: slot.mealType })),
  })

  if (error) return { status: 'error', message: messageForDatabaseError(error.message), errors: {} }
  if (!trackerId) return { status: 'error', message: 'Your tracker was not saved. Please try again.', errors: {} }

  revalidatePath('/student-dashboard')
  revalidatePath('/student-dashboard/profile')

  const summary = calculateTrackerSummary({
    plan: {
      startDate: value.startDate,
      planUnit: value.planUnit,
      planQuantity: value.planQuantity,
      skipsExtendPlan: value.skipsExtendPlan,
      pricePaidMinor: value.pricePaidMinor,
    },
    slots: value.slots,
    away: [],
    today,
  })
  return { status: 'created', trackerId, messName, summary }
}
