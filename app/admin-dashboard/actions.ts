'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'

const approvalSchema = z.object({
  userId: z.string().uuid(),
  applicationId: z.string().uuid(),
})
const disputeIdSchema = z.string().uuid()

export type ApproveOwnerResult =
  | { success: true; message: string }
  | { success: false; message: string }

export type OpenDispute = {
  dispute_id: string
  student_name: string
  owner_name: string
  meal_date: string
  meal_type: string
  reason: string
  created_at: string
}
export type DisputeActionResult = { success: true; message: string } | { success: false; message: string }

export async function approveOwner(userId: string, applicationId: string): Promise<ApproveOwnerResult> {
  await requireRole('admin')
  const parsed = approvalSchema.safeParse({ userId, applicationId })
  if (!parsed.success) return { success: false, message: 'The application details are invalid. Refresh and try again.' }

  const supabase = await createClient()
  const { data: messId, error } = await supabase.rpc('admin_approve_owner_application', {
    p_user_id: parsed.data.userId,
    p_application_id: parsed.data.applicationId,
  })

  if (error || !messId) {
    const message = error?.message ?? ''
    if (message.includes('PENDING_APPLICATION_NOT_FOUND')) return { success: false, message: 'This application is no longer pending. Refresh the dashboard.' }
    if (message.includes('APPLICANT_MUST_BE_STUDENT')) return { success: false, message: 'This applicant is no longer a student. Review the account before proceeding.' }
    return { success: false, message: 'Approval could not be completed. Please refresh and try again.' }
  }

  revalidatePath('/admin-dashboard')
  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  return { success: true, message: 'Owner access granted. The mess listing is pending its separate listing review.' }
}

async function resolveDispute(disputeId: string, rpcName: 'admin_resolve_dispute_for_student' | 'admin_resolve_dispute_for_owner'): Promise<DisputeActionResult> {
  await requireRole('admin')
  const parsed = disputeIdSchema.safeParse(disputeId)
  if (!parsed.success) return { success: false, message: 'Invalid dispute. Refresh and try again.' }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc(rpcName, { p_dispute_id: parsed.data })
  if (error || !data) {
    const message = error?.message ?? ''
    if (message.includes('OPEN_DISPUTE_NOT_FOUND')) return { success: false, message: 'This dispute is no longer open. Refresh the page.' }
    return { success: false, message: 'The dispute could not be resolved. No ledger history was changed.' }
  }
  revalidatePath('/admin-dashboard')
  revalidatePath('/student-dashboard')
  revalidatePath('/owner-dashboard')
  return { success: true, message: 'Dispute resolved and a new ledger event was appended.' }
}

export async function resolveDisputeForStudent(disputeId: string): Promise<DisputeActionResult> {
  return resolveDispute(disputeId, 'admin_resolve_dispute_for_student')
}

export async function resolveDisputeForOwner(disputeId: string): Promise<DisputeActionResult> {
  return resolveDispute(disputeId, 'admin_resolve_dispute_for_owner')
}
