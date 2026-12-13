'use server'

import { revalidatePath } from 'next/cache'
import { ownerApplicationSchema } from '@/app/apply-owner/schema'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'

export type SubmitOwnerApplicationResult =
  | { success: true; message: string }
  | { success: false; message: string }

export async function submitOwnerApplication(input: unknown): Promise<SubmitOwnerApplicationResult> {
  const user = await requireRole('student')
  const parsed = ownerApplicationSchema.safeParse(input)

  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { success: false, message: issue?.message ?? 'Check the details and try again.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('owner_applications').insert({
    user_id: user.id,
    mess_name: parsed.data.mess_name,
    phone_number: parsed.data.phone_number,
    upi_id: parsed.data.upi_id,
    status: 'pending',
  })

  if (error) {
    if (error.code === '23505') {
      return { success: false, message: 'You already have a pending owner application. Please wait for the review.' }
    }
    return { success: false, message: 'Your application could not be submitted. Please try again.' }
  }

  revalidatePath('/apply-owner')
  revalidatePath('/student-dashboard')
  return { success: true, message: 'Application submitted. You can continue using your student account while it is reviewed.' }
}
