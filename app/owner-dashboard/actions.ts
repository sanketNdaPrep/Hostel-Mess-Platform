"use server"

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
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
