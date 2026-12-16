"use server"

import { revalidatePath, revalidateTag } from 'next/cache'
import { PUBLIC_LISTINGS_TAG } from '@/lib/discovery/public-listings'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'
import type { Database } from '@/types/database'

const paymentDetailsSchema = z.object({
  messId: z.string().uuid(),
  upiId: z.string().trim().min(3).max(255).regex(/^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/, 'Enter a valid UPI ID.'),
  phoneNumber: z.string().trim().min(10).max(20).regex(/^\+?[0-9][0-9\s()-]{8,18}$/, 'Enter a valid phone number.'),
  qrCodeUrl: z.string().url(),
})

export type SaveMessPaymentResult =
  | { success: true; message: string }
  | { success: false; message: string }

type SaveMessPaymentArgs = Database['public']['Functions']['save_mess_payment_details']['Args']
type SaveMessPaymentRpcResponse = { data: boolean | null; error: { message: string } | null }
type SaveMessPaymentRpc = (
  functionName: 'save_mess_payment_details',
  args: SaveMessPaymentArgs
) => Promise<SaveMessPaymentRpcResponse>

function readString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' ? value : undefined
}

export async function saveMessPaymentDetails(formData: FormData): Promise<SaveMessPaymentResult> {
  const user = await requireRole('mess_owner')
  const parsed = paymentDetailsSchema.safeParse({
    messId: readString(formData, 'mess_id'),
    upiId: readString(formData, 'upi_id'),
    phoneNumber: readString(formData, 'phone_number'),
    qrCodeUrl: readString(formData, 'qr_code_url'),
  })

  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? 'Check the payment details and try again.' }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseUrl) return { success: false, message: 'Payment storage is not configured.' }

  const expectedObjectPrefix =
    supabaseUrl.replace(/\/$/, '') +
    '/storage/v1/object/public/mess-payment-qr/' +
    user.id +
    '/' +
    parsed.data.messId +
    '/'

  if (!parsed.data.qrCodeUrl.startsWith(expectedObjectPrefix)) {
    return { success: false, message: 'Upload the QR image using this payment form.' }
  }

  const supabase = await createClient()
  const saveRpc = supabase.rpc.bind(supabase) as unknown as SaveMessPaymentRpc
  const { data, error } = await saveRpc('save_mess_payment_details', {
    p_mess_id: parsed.data.messId,
    p_upi_id: parsed.data.upiId,
    p_phone_number: parsed.data.phoneNumber,
    p_qr_code_url: parsed.data.qrCodeUrl,
  })

  if (error || data !== true) {
    return { success: false, message: 'Payment details could not be saved. Confirm that this mess belongs to your account and try again.' }
  }

  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  revalidateTag(PUBLIC_LISTINGS_TAG, 'max')
  return { success: true, message: 'Payment details saved successfully.' }
}
