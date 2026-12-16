'use server'

import { revalidatePath } from 'next/cache'
import { ownerApplicationSchema } from '@/app/apply-owner/schema'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Database } from '@/types/database'

export type BecomeMessOwnerResult =
  | { success: true; messId: string }
  | { success: false; message: string }

type BecomeMessOwnerArgs = Database['public']['Functions']['become_mess_owner']['Args']
type BecomeMessOwnerRpc = (
  functionName: 'become_mess_owner',
  args: BecomeMessOwnerArgs
) => Promise<{ data: string | null; error: { message: string } | null }>

// Instant owner onboarding. The database function is the only thing that can grant
// the mess_owner role: it re-checks the caller, validates the details again and
// creates the (pending) mess. The mess goes live by itself once the setup checklist is complete.
export async function becomeMessOwner(input: unknown): Promise<BecomeMessOwnerResult> {
  await requireRole('student')
  const parsed = ownerApplicationSchema.safeParse(input)

  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { success: false, message: issue?.message ?? 'Check the details and try again.' }
  }

  const supabase = await createClient()
  const rpc = supabase.rpc.bind(supabase) as unknown as BecomeMessOwnerRpc
  const { data: messId, error } = await rpc('become_mess_owner', {
    p_mess_name: parsed.data.mess_name,
    p_phone_number: parsed.data.phone_number,
    p_upi_id: parsed.data.upi_id,
  })

  if (error || !messId) {
    if (error?.message.includes('STUDENT_ROLE_REQUIRED')) {
      return { success: false, message: 'Only a student account can start a mess listing. If you already own a mess, open the owner dashboard.' }
    }
    if (error?.message.includes('INVALID_OWNER_DETAILS')) {
      return { success: false, message: 'Check the mess name, phone number and UPI ID, then try again.' }
    }
    return { success: false, message: 'Your mess could not be created. Please try again.' }
  }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return { success: true, messId }
}
