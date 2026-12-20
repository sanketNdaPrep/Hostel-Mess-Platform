"use server"

import { randomUUID } from 'node:crypto'
import { revalidatePath, revalidateTag } from 'next/cache'
import { PUBLIC_LISTINGS_TAG } from '@/lib/discovery/public-listings'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import {
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
  normalizeRejectionReason,
} from '@/lib/payments/reject-reason'
import type { Database, Json } from '@/types/database'

const requestSchema = z.object({
  subscriptionId: z.string().uuid(),
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const parsed = new Date(value + 'T00:00:00.000Z')
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }),
  mealType: z.enum(['breakfast', 'lunch', 'dinner']),
  idempotencyKey: z.string().uuid().optional(),
})

type MarkMealServedArgs = Database['public']['Functions']['mark_meal_served']['Args']
type RpcResponse = { data: Json | null; error: { message: string } | null }
type MarkMealServedRpc = (functionName: 'mark_meal_served', args: MarkMealServedArgs) => Promise<RpcResponse>

const responseSchema = z.object({
  event_id: z.string().uuid(),
  dispute_id: z.string().uuid().nullable(),
  disputed: z.boolean(),
})

export type MarkServedActionResult =
  | { success: true; eventId: string; disputeId: string | null; disputed: boolean }
  | { success: false; message: string }

function readFormString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' ? value : undefined
}

function messageForDatabaseError(message: string): string {
  if (message.includes('MEAL_SLOT_NOT_SCHEDULED')) return 'This meal has not been scheduled for this student.'
  if (message.includes('MEAL_SLOT_ALREADY_FINALIZED')) return 'This meal has already been marked and cannot be changed.'
  if (message.includes('SUBSCRIPTION_NOT_ACTIVE')) return 'This student no longer has an active subscription.'
  if (message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) return 'This student is not subscribed to a mess you own.'
  if (message.includes('MEAL_NOT_INCLUDED_IN_SUBSCRIPTION')) return 'This meal is not included in the student subscription.'
  if (message.includes('MEAL_NOT_AVAILABLE_ON_DATE')) return 'This meal is not configured as available for that date.'
  if (message.includes('CANNOT_MARK_FUTURE_MEAL_SERVED')) return 'A future meal cannot be marked as served.'
  if (message.includes('CANNOT_MARK_FUTURE_MEAL_NOT_SERVED')) return 'A future meal cannot be marked as not served.'
  if (message.includes('MEAL_ALREADY_PAUSED_BY_STUDENT')) return 'The student already paused this meal, so nothing is owed.'
  if (message.includes('MESS_OWNER_ROLE_REQUIRED')) return 'A verified mess owner account is required.'
  return 'The served status could not be saved. Please try again.'
}

async function performMarkMealServed(formData: FormData): Promise<{
  eventId: string
  disputeId: string | null
  disputed: boolean
}> {
  const parsed = requestSchema.safeParse({
    subscriptionId: readFormString(formData, 'subscription_id'),
    mealDate: readFormString(formData, 'meal_date'),
    mealType: readFormString(formData, 'meal_type'),
    idempotencyKey: readFormString(formData, 'idempotency_key'),
  })
  if (!parsed.success) throw new Error('Invalid meal verification request.')

  const supabase = await createClient()
  const markRpc = supabase.rpc.bind(supabase) as unknown as MarkMealServedRpc
  const { data, error } = await markRpc('mark_meal_served', {
    p_subscription_id: parsed.data.subscriptionId,
    p_meal_date: parsed.data.mealDate,
    p_meal_type: parsed.data.mealType,
    p_idempotency_key: parsed.data.idempotencyKey ?? randomUUID(),
  })
  if (error) throw new Error(messageForDatabaseError(error.message))

  const response = responseSchema.safeParse(data)
  if (!response.success) throw new Error('The meal verification returned an invalid response.')

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return {
    eventId: response.data.event_id,
    disputeId: response.data.dispute_id,
    disputed: response.data.disputed,
  }
}

type MarkMealNotServedArgs = Database['public']['Functions']['mark_meal_not_served']['Args']
type MarkMealNotServedRpc = (
  functionName: 'mark_meal_not_served',
  args: MarkMealNotServedArgs
) => Promise<RpcResponse>

const notServedResponseSchema = z.object({ event_id: z.string().uuid() })

export type MarkNotServedActionResult =
  | { success: true; eventId: string }
  | { success: false; message: string }

/**
 * The mess failed to serve this meal. The database appends OWNER_MARKED_NOT_SERVED,
 * the meal is credited back, and the calculated end date moves later.
 */
export async function markMealNotServedForDashboard(formData: FormData): Promise<MarkNotServedActionResult> {
  await requireRole('mess_owner')
  const parsed = requestSchema.safeParse({
    subscriptionId: readFormString(formData, 'subscription_id'),
    mealDate: readFormString(formData, 'meal_date'),
    mealType: readFormString(formData, 'meal_type'),
    idempotencyKey: readFormString(formData, 'idempotency_key'),
  })
  if (!parsed.success) return { success: false, message: 'Invalid meal verification request.' }

  const supabase = await createClient()
  const markRpc = supabase.rpc.bind(supabase) as unknown as MarkMealNotServedRpc
  const { data, error } = await markRpc('mark_meal_not_served', {
    p_subscription_id: parsed.data.subscriptionId,
    p_meal_date: parsed.data.mealDate,
    p_meal_type: parsed.data.mealType,
    p_idempotency_key: parsed.data.idempotencyKey ?? randomUUID(),
  })
  if (error) {
    const message = messageForDatabaseError(error.message)
    return {
      success: false,
      message: message.startsWith('The served status')
        ? 'The not-served status could not be saved. Please try again.'
        : message,
    }
  }

  const response = notServedResponseSchema.safeParse(data)
  if (!response.success) return { success: false, message: 'The meal verification returned an invalid response.' }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return { success: true, eventId: response.data.event_id }
}

const messCoordinatesSchema = z.object({
  messId: z.string().uuid(),
  latitude: z.string().trim().min(1).transform(Number).pipe(z.number().finite().min(-90).max(90)),
  longitude: z.string().trim().min(1).transform(Number).pipe(z.number().finite().min(-180).max(180)),
})

export type SaveMessCoordinatesResult = { success: true; message: string } | { success: false; message: string }

type SaveMessCoordinatesRpc = (
  functionName: 'save_mess_coordinates',
  args: { p_mess_id: string; p_latitude: number; p_longitude: number }
) => Promise<{ data: boolean | null; error: { message: string } | null }>

export async function saveMessCoordinates(formData: FormData): Promise<SaveMessCoordinatesResult> {
  await requireRole('mess_owner')
  const parsed = messCoordinatesSchema.safeParse({
    messId: formData.get('mess_id'),
    latitude: formData.get('latitude'),
    longitude: formData.get('longitude'),
  })
  if (!parsed.success) return { success: false, message: 'Enter valid latitude and longitude coordinates.' }

  const supabase = await createClient()
  const saveCoordinatesRpc = supabase.rpc.bind(supabase) as unknown as SaveMessCoordinatesRpc
  const { data: saved, error } = await saveCoordinatesRpc('save_mess_coordinates', {
    p_mess_id: parsed.data.messId,
    p_latitude: parsed.data.latitude,
    p_longitude: parsed.data.longitude,
  })

  if (error || saved !== true) {
    return { success: false, message: 'The location could not be saved. Check that this mess belongs to your owner account.' }
  }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  revalidateTag(PUBLIC_LISTINGS_TAG, 'max')
  return { success: true, message: 'Mess coordinates saved. Students can now find your mess nearby.' }
}

export async function markMealServedForDashboard(formData: FormData): Promise<MarkServedActionResult> {
  await requireRole('mess_owner')
  try {
    const result = await performMarkMealServed(formData)
    return { success: true, ...result }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'The served status could not be saved. Please try again.',
    }
  }
}


const activateSubscriptionSchema = z.object({
  subscriptionId: z.string().uuid(),
  studentId: z.string().uuid(),
  planId: z.string().uuid(),
})

export type ActivateSubscriptionResult =
  | { success: true; subscriptionId: string }
  | { success: false; message: string }

type ActivatePendingSubscriptionArgs =
  Database['public']['Functions']['activate_pending_subscription']['Args']

type ActivatePendingSubscriptionRpc = (
  functionName: 'activate_pending_subscription',
  args: ActivatePendingSubscriptionArgs
) => Promise<{ data: string | null; error: { message: string } | null }>

/**
 * Verifies a manual UPI transfer and activates the exact pending subscription.
 * The database RPC independently verifies the owner role and mess ownership.
 */
export async function activateSubscription(
  subscriptionId: string,
  studentId: string,
  planId: string
): Promise<ActivateSubscriptionResult> {
  await requireRole('mess_owner')

  const parsed = activateSubscriptionSchema.safeParse({ subscriptionId, studentId, planId })
  if (!parsed.success) {
    return { success: false, message: 'This payment request is invalid. Refresh and try again.' }
  }

  const supabase = await createClient()
  const activateRpc = supabase.rpc.bind(supabase) as unknown as ActivatePendingSubscriptionRpc
  const { data, error } = await activateRpc('activate_pending_subscription', {
    p_subscription_id: parsed.data.subscriptionId,
    p_student_id: parsed.data.studentId,
    p_plan_id: parsed.data.planId,
  })

  if (error) {
    if (error.message.includes('SUBSCRIPTION_NOT_PENDING')) {
      return { success: false, message: 'This payment request is no longer pending.' }
    }
    if (error.message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) {
      return { success: false, message: 'This request does not belong to a mess you own.' }
    }
    if (error.message.includes('MESS_OWNER_ROLE_REQUIRED') || error.message.includes('AUTHENTICATION_REQUIRED')) {
      return { success: false, message: 'A verified mess owner session is required. Sign in again.' }
    }
    return { success: false, message: 'Payment verification could not be saved. Please refresh and try again.' }
  }

  if (!data) {
    return { success: false, message: 'The subscription was not activated. Please try again.' }
  }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return { success: true, subscriptionId: data }
}

const rejectSubscriptionSchema = z.object({
  subscriptionId: z.string().uuid(),
})

export type RejectSubscriptionResult =
  | { success: true; subscriptionId: string }
  | { success: false; message: string }

type RejectPendingSubscriptionArgs =
  Database['public']['Functions']['reject_pending_subscription']['Args']

type RejectPendingSubscriptionRpc = (
  functionName: 'reject_pending_subscription',
  args: RejectPendingSubscriptionArgs
) => Promise<{ data: string | null; error: { message: string } | null }>

/**
 * Rejects a pending payment request with a reason the student can read.
 * The database function rechecks the owner role, mess ownership and that the request is still pending.
 */
export async function rejectSubscription(
  subscriptionId: string,
  reason: string
): Promise<RejectSubscriptionResult> {
  await requireRole('mess_owner')

  const parsed = rejectSubscriptionSchema.safeParse({ subscriptionId })
  if (!parsed.success) {
    return { success: false, message: 'This payment request is invalid. Refresh and try again.' }
  }
  const normalized = normalizeRejectionReason(reason)
  if (!normalized.valid) {
    return { success: false, message: normalized.message }
  }

  const supabase = await createClient()
  const rejectRpc = supabase.rpc.bind(supabase) as unknown as RejectPendingSubscriptionRpc
  const { data, error } = await rejectRpc('reject_pending_subscription', {
    p_subscription_id: parsed.data.subscriptionId,
    p_reason: normalized.reason,
  })

  if (error) {
    if (error.message.includes('SUBSCRIPTION_NOT_PENDING')) {
      return { success: false, message: 'This payment request is no longer pending.' }
    }
    if (error.message.includes('SUBSCRIPTION_NOT_ACCESSIBLE')) {
      return { success: false, message: 'This request does not belong to a mess you own.' }
    }
    if (error.message.includes('INVALID_REASON')) {
      return { success: false, message: 'The reason must be between ' + REJECTION_REASON_MIN_LENGTH + ' and ' + REJECTION_REASON_MAX_LENGTH + ' characters.' }
    }
    if (error.message.includes('MESS_OWNER_ROLE_REQUIRED') || error.message.includes('AUTHENTICATION_REQUIRED')) {
      return { success: false, message: 'A verified mess owner session is required. Sign in again.' }
    }
    return { success: false, message: 'The request could not be rejected. Please refresh and try again.' }
  }

  if (!data) {
    return { success: false, message: 'The request was not rejected. Please try again.' }
  }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return { success: true, subscriptionId: data }
}
