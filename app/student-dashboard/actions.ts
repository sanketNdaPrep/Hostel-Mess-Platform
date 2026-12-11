"use server"

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Database } from '@/types/database'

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
  // Supabase JS 2.45's generic RPC overload resolves this newly generated
  // function's args as undefined through the older SSR client type. This
  // adapter keeps the exact generated Args type while preserving the typed
  // response and avoiding an unsafe any cast.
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
