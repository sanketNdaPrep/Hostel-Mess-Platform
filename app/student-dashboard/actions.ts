"use server"

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import { browserPushSubscriptionSchema, pushEndpointSchema } from '@/lib/push/subscription-schema'
import type { Database } from '@/types/database'
import { messageForNotServedError, normalizeNotServedReason } from '@/lib/ledger/not-served'

const mealPauseRequestSchema = z.object({
  subscriptionId: z.string().uuid(),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const parsed = new Date(value + 'T00:00:00.000Z')
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }),
  mealType: z.enum(['breakfast', 'lunch', 'dinner']),
  idempotencyKey: z.string().uuid().optional(),
})

type ToggleMealPauseArgs = Database['public']['Functions']['toggle_meal_pause']['Args']

type ToggleMealPauseRpcResponse = {
  data: string | null
  error: { message: string } | null
}

type ToggleMealPauseRpc = (
  functionName: 'toggle_meal_pause',
  args: ToggleMealPauseArgs
) => Promise<ToggleMealPauseRpcResponse>

function readFormString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' ? value : undefined
}

function messageForDatabaseError(message: string): string {
  if (message.includes('MEAL_CUTOFF_PASSED')) {
    return 'The pause cutoff time has passed for this meal. No change was made.'
  }
  if (message.includes('MEAL_SLOT_NOT_SCHEDULED')) {
    return 'This meal has not been scheduled yet.'
  }
  if (message.includes('MEAL_SLOT_ALREADY_FINALIZED')) {
    return 'This meal has already been marked by the mess and can no longer be changed.'
  }
  if (message.includes('MEAL_NOT_AVAILABLE_ON_DATE')) {
    return 'This meal is not available on the selected date.'
  }
  if (message.includes('MEAL_NOT_INCLUDED_IN_SUBSCRIPTION')) {
    return 'This meal is not included in your subscription.'
  }
  if (message.includes('SUBSCRIPTION_NOT_ACTIVE')) {
    return 'Your subscription is not active.'
  }
  if (message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) {
    return 'This subscription does not belong to your account.'
  }
  return 'The meal pause could not be updated. Please try again.'
}

/**
 * Appends STUDENT_PAUSED or STUDENT_UNPAUSED to the canonical event ledger.
 * The database function is the authority for the current IST cutoff and slot state.
 */
async function performToggleMealPause(formData: FormData): Promise<{
  eventId: string
}> {
  const parsed = mealPauseRequestSchema.safeParse({
    subscriptionId: readFormString(formData, 'subscription_id'),
    mealDate: readFormString(formData, 'meal_date'),
    mealType: readFormString(formData, 'meal_type'),
    idempotencyKey: readFormString(formData, 'idempotency_key'),
  })

  if (!parsed.success) {
    throw new Error('Invalid meal pause request.')
  }

  const supabase = await createClient()
  // Supabase JS 2.45's generic RPC overload resolves this generated function's
  // args as undefined through the older SSR client type. Keep the exact Args type.
  const toggleRpc = supabase.rpc.bind(supabase) as unknown as ToggleMealPauseRpc
  const { data: eventId, error: toggleError } = await toggleRpc('toggle_meal_pause', {
    p_subscription_id: parsed.data.subscriptionId,
    p_meal_date: parsed.data.mealDate,
    p_meal_type: parsed.data.mealType,
    p_idempotency_key: parsed.data.idempotencyKey ?? randomUUID(),
  })

  if (toggleError) {
    throw new Error(messageForDatabaseError(toggleError.message))
  }

  if (!eventId) {
    throw new Error('The meal pause request did not return a ledger event.')
  }

  revalidatePath('/student-dashboard')
  return { eventId }
}

export type MealPauseActionResult =
  | { success: true; eventId: string }
  | { success: false; message: string }

/**
 * Dashboard wrapper: returns expected errors as data so the student stays on the page.
 * The underlying action still performs all validation and the database enforces cutoff.
 */
export async function toggleMealPause(formData: FormData): Promise<{ eventId: string }> {
  await requireRole('student')
  return performToggleMealPause(formData)
}

export async function toggleMealPauseForDashboard(
  formData: FormData
): Promise<MealPauseActionResult> {
  await requireRole('student')
  try {
    const result = await performToggleMealPause(formData)
    return { success: true, eventId: result.eventId }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error
        ? error.message
        : 'The meal pause could not be updated. Please try again.',
    }
  }
}

export type PendingSubscriptionActionResult =
  | { success: true; subscriptionId: string }
  | { success: false; message: string }

/** Creates a payment-pending subscription; activation is a separate owner/admin workflow. */
export async function createPendingSubscriptionForDashboard(
  planId: string
): Promise<PendingSubscriptionActionResult> {
  await requireRole('student')

  const parsedPlanId = z.string().uuid().safeParse(planId)
  if (!parsedPlanId.success) {
    return { success: false, message: 'Choose a valid meal plan and try again.' }
  }

  const supabase = await createClient()
  type CreatePendingSubscriptionArgs =
    Database['public']['Functions']['create_pending_subscription']['Args']
  type CreatePendingSubscriptionRpcResponse = {
    data: string | null
    error: { message: string } | null
  }
  type CreatePendingSubscriptionRpc = (
    functionName: 'create_pending_subscription',
    args: CreatePendingSubscriptionArgs
  ) => Promise<CreatePendingSubscriptionRpcResponse>
  const createPendingRpc = supabase.rpc.bind(supabase) as unknown as CreatePendingSubscriptionRpc
  const { data: subscriptionId, error } = await createPendingRpc('create_pending_subscription', {
    p_plan_id: parsedPlanId.data,
  })

  if (error) {
    if (error.message.includes('SUBSCRIPTION_ALREADY_EXISTS')) {
      return { success: false, message: 'You already have a subscription or payment request for this mess.' }
    }
    if (error.message.includes('MESS_PAYMENT_NOT_CONFIGURED')) {
      return { success: false, message: 'This mess has not completed its UPI payment setup yet.' }
    }
    if (error.message.includes('PLAN_NOT_AVAILABLE')) {
      return { success: false, message: 'This plan is no longer available. Refresh the page and try another plan.' }
    }
    if (error.message.includes('MESS_NEW_SUBSCRIBER_LIMIT')) {
      return { success: false, message: 'This mess is new and has reached its early subscriber limit. It will open to more students as it collects reviews. Try again later or choose another mess.' }
    }
    if (error.message.includes('AUTHENTICATION_REQUIRED') || error.message.includes('STUDENT_ROLE_REQUIRED')) {
      return { success: false, message: 'Your student session could not be verified. Please sign in again.' }
    }
    return { success: false, message: 'We could not create your payment request. Please try again.' }
  }

  if (!subscriptionId) {
    return { success: false, message: 'The payment request was not saved. Please try again.' }
  }

  revalidatePath('/student-dashboard')
  return { success: true, subscriptionId }
}

export type CancelPendingSubscriptionResult =
  | { success: true }
  | { success: false; message: string }

type CancelPendingSubscriptionArgs =
  Database['public']['Functions']['cancel_pending_subscription']['Args']

type CancelPendingSubscriptionRpc = (
  functionName: 'cancel_pending_subscription',
  args: CancelPendingSubscriptionArgs
) => Promise<{ data: string | null; error: { message: string } | null }>

/** Lets a student withdraw their own payment request while the owner has not confirmed it. */
export async function cancelPendingSubscription(
  subscriptionId: string
): Promise<CancelPendingSubscriptionResult> {
  await requireRole('student')

  const parsedId = z.string().uuid().safeParse(subscriptionId)
  if (!parsedId.success) {
    return { success: false, message: 'This payment request is invalid. Refresh the page and try again.' }
  }

  const supabase = await createClient()
  const cancelRpc = supabase.rpc.bind(supabase) as unknown as CancelPendingSubscriptionRpc
  const { data, error } = await cancelRpc('cancel_pending_subscription', {
    p_subscription_id: parsedId.data,
  })

  if (error) {
    if (error.message.includes('SUBSCRIPTION_NOT_PENDING')) {
      return { success: false, message: 'This request was already confirmed or closed, so it cannot be cancelled. Refresh the page.' }
    }
    if (error.message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) {
      return { success: false, message: 'This request could not be found on your account.' }
    }
    if (error.message.includes('AUTHENTICATION_REQUIRED') || error.message.includes('STUDENT_ROLE_REQUIRED')) {
      return { success: false, message: 'Your student session could not be verified. Please sign in again.' }
    }
    return { success: false, message: 'We could not cancel your request. Please try again.' }
  }

  if (!data) {
    return { success: false, message: 'The request was not cancelled. Please try again.' }
  }

  revalidatePath('/student-dashboard')
  revalidatePath('/owner-dashboard')
  return { success: true }
}

export type MessReviewActionResult =
  | { success: true }
  | { success: false; message: string }

const messReviewSchema = z.object({
  messId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(''),
})

export async function submitMessReview(input: {
  messId: string
  rating: number
  comment?: string
}): Promise<MessReviewActionResult> {
  const user = await requireRole('student')
  const parsed = messReviewSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, message: 'Choose a rating from 1 to 5 and keep your review under 1,000 characters.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('reviews').insert({
    student_id: user.id,
    mess_id: parsed.data.messId,
    rating: parsed.data.rating,
    comment: parsed.data.comment || null,
  })

  if (error) {
    if (error.code === '23505') {
      return { success: false, message: 'You have already reviewed this mess.' }
    }
    if (error.code === '42501' || error.message.includes('row-level security')) {
      return { success: false, message: 'Only students with an active or completed subscription can review this mess.' }
    }
    return { success: false, message: 'Your review could not be saved. Please try again.' }
  }

  revalidatePath('/student-dashboard')
  return { success: true }
}

export type PushSubscriptionActionResult =
  | { success: true }
  | { success: false; message: string }

export async function savePushSubscription(input: {
  endpoint: string
  expirationTime?: number | null
  keys: { p256dh: string; auth: string }
}): Promise<PushSubscriptionActionResult> {
  await requireRole('student')
  const parsed = browserPushSubscriptionSchema.safeParse(input)
  if (!parsed.success) return { success: false, message: 'The browser subscription could not be validated. Please try again.' }

  // The browser endpoint belongs to the browser, not the student: the database function moves it to the
  // signed-in student when someone else used this browser before.
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
    p_expiration_time: parsed.data.expirationTime ? new Date(parsed.data.expirationTime).toISOString() : undefined,
  })

  if (error) return { success: false, message: 'Your notification settings could not be saved. Please try again.' }
  revalidatePath('/student-dashboard')
  return { success: true }
}

/** True only when this browser endpoint is registered to the signed-in student (RLS hides other students' rows). */
export async function isPushSubscriptionActive(endpoint: string): Promise<boolean> {
  const user = await requireRole('student')
  const parsed = pushEndpointSchema.safeParse(endpoint)
  if (!parsed.success) return false

  const supabase = await createClient()
  const { data, error } = await supabase.from('push_subscriptions')
    .select('id')
    .eq('student_id', user.id)
    .eq('endpoint', parsed.data)
    .maybeSingle()
  return !error && Boolean(data)
}

export async function removePushSubscription(endpoint: string): Promise<PushSubscriptionActionResult> {
  const user = await requireRole('student')
  const parsed = pushEndpointSchema.safeParse(endpoint)
  if (!parsed.success) return { success: false, message: 'The browser subscription is invalid.' }

  const supabase = await createClient()
  const { error } = await supabase.from('push_subscriptions')
    .delete()
    .eq('student_id', user.id)
    .eq('endpoint', parsed.data)

  if (error) return { success: false, message: 'Your notification subscription could not be removed.' }
  revalidatePath('/student-dashboard')
  return { success: true }
}

const notServedRequestSchema = z.object({
  subscriptionId: z.string().uuid(),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const parsed = new Date(value + 'T00:00:00.000Z')
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }),
  mealType: z.enum(['breakfast', 'lunch', 'dinner']),
})

type RaiseNotServedArgs = Database['public']['Functions']['raise_not_served_dispute']['Args']
type RaiseNotServedRpc = (
  functionName: 'raise_not_served_dispute',
  args: RaiseNotServedArgs
) => Promise<{ data: unknown; error: { message: string } | null }>

export type NotServedActionResult =
  | { success: true; alreadyOpen: boolean }
  | { success: false; message: string }

/**
 * Student says "I wasn't served" for a meal inside the 48-hour window. The database function is the authority:
 * it rechecks the student, the subscription, that the meal was scheduled, not paused and is over, the window,
 * and that the slot is not already settled, then opens a dispute and appends DISPUTE_OPENED. It never edits history.
 * Expected problems come back as data so the student stays on the page.
 */
export async function raiseNotServedDisputeForDashboard(formData: FormData): Promise<NotServedActionResult> {
  await requireRole('student')

  const parsed = notServedRequestSchema.safeParse({
    subscriptionId: readFormString(formData, 'subscription_id'),
    mealDate: readFormString(formData, 'meal_date'),
    mealType: readFormString(formData, 'meal_type'),
  })
  if (!parsed.success) return { success: false, message: 'That meal could not be identified. Refresh the page and try again.' }

  const reason = normalizeNotServedReason(readFormString(formData, 'reason'))
  if (!reason.valid) return { success: false, message: reason.message }

  const supabase = await createClient()
  const raiseRpc = supabase.rpc.bind(supabase) as unknown as RaiseNotServedRpc
  const { data, error } = await raiseRpc('raise_not_served_dispute', {
    p_subscription_id: parsed.data.subscriptionId,
    p_meal_date: parsed.data.mealDate,
    p_meal_type: parsed.data.mealType,
    p_reason: reason.reason,
  })
  if (error) return { success: false, message: messageForNotServedError(error.message) }

  const alreadyOpen =
    typeof data === 'object' && data !== null && 'already_open' in data && (data as { already_open: unknown }).already_open === true
  revalidatePath('/student-dashboard')
  return { success: true, alreadyOpen }
}
