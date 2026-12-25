"use server"

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import {
  browserPushSubscriptionSchema,
  pushEndpointSchema,
  type BrowserPushSubscriptionInput,
} from '@/lib/push/subscription-schema'

export type OwnerPushActionResult =
  | { success: true }
  | { success: false; message: string }

/** Registers this browser for payment-request alerts. The database function re-checks the owner role. */
export async function saveOwnerPushSubscription(input: BrowserPushSubscriptionInput): Promise<OwnerPushActionResult> {
  await requireRole('mess_owner')
  const parsed = browserPushSubscriptionSchema.safeParse(input)
  if (!parsed.success) return { success: false, message: 'The browser subscription could not be validated. Please try again.' }

  // The endpoint belongs to the browser: the database function moves it to the signed-in owner
  // when someone else used this browser before.
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
    p_expiration_time: parsed.data.expirationTime ? new Date(parsed.data.expirationTime).toISOString() : undefined,
  })

  if (error) return { success: false, message: 'Your alert settings could not be saved. Please try again.' }
  revalidatePath('/owner-dashboard')
  return { success: true }
}

/** True only when this browser endpoint is registered to the signed-in owner (RLS hides other users' rows). */
export async function isOwnerPushSubscriptionActive(endpoint: string): Promise<boolean> {
  const user = await requireRole('mess_owner')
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

export async function removeOwnerPushSubscription(endpoint: string): Promise<OwnerPushActionResult> {
  const user = await requireRole('mess_owner')
  const parsed = pushEndpointSchema.safeParse(endpoint)
  if (!parsed.success) return { success: false, message: 'The browser subscription is invalid.' }

  const supabase = await createClient()
  const { error } = await supabase.from('push_subscriptions')
    .delete()
    .eq('student_id', user.id)
    .eq('endpoint', parsed.data)

  if (error) return { success: false, message: 'Your alert subscription could not be removed.' }
  revalidatePath('/owner-dashboard')
  return { success: true }
}
