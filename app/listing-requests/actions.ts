'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { messageForListingRequestError, parseListingRequest } from '@/lib/listings/listing-requests'

export type ListingRequestResult = { success: true; message: string } | { success: false; message: string }

const messIdSchema = z.string().uuid()

/**
 * A signed-in student (removal) or mess owner (claim or removal) sends a request about an imported listing.
 * The database function repeats the role, listing, length and duplicate checks and writes the row;
 * nothing here can change the listing itself.
 */
export async function submitListingRequest(input: {
  messId: string
  kind: string
  details: string
  phone: string
}): Promise<ListingRequestResult> {
  const supabase = await createClient()
  const { data: claims, error: claimsError } = await supabase.auth.getClaims()
  if (claimsError || !claims?.claims.sub) return { success: false, message: 'Sign in again to send this request.' }

  const messId = messIdSchema.safeParse(input.messId)
  if (!messId.success) return { success: false, message: 'This listing could not be found. Refresh and try again.' }
  const parsed = parseListingRequest({ kind: input.kind, details: input.details, phone: input.phone })
  if (!parsed.ok) return { success: false, message: parsed.message }

  const { error } = await supabase.rpc('submit_listing_request', {
    p_mess_id: messId.data,
    p_kind: parsed.kind,
    p_details: parsed.details,
    p_contact_phone: parsed.phone,
  })
  if (error) return { success: false, message: messageForListingRequestError(error.message) }

  revalidatePath('/owner-dashboard/claim')
  revalidatePath('/student-dashboard/mess/' + messId.data)
  revalidatePath('/admin-dashboard')
  return {
    success: true,
    message: parsed.kind === 'claim'
      ? 'Request sent. The admin will call the number listed for this mess to confirm it is yours.'
      : 'Request sent. The admin will review it and may call the number you gave.',
  }
}
