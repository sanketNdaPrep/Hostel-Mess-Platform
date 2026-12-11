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
