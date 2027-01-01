'use server'

import { revalidatePath } from 'next/cache'
import { parseFullName, parseProfileDetails, type DetailsField } from '@/lib/profile/details'
import { createClient } from '@/utils/supabase/server'

export type SaveDetailsResult =
  | { ok: true }
  | { ok: false; message: string; field?: DetailsField | 'full_name' }

const FORM_KEYS = ['phone', 'bio', 'hostel_name', 'city', 'area', 'food_preference'] as const

/**
 * Saves the signed-in person's name (when the form sends one) and optional details (students and mess owners alike). It only ever touches the
 * caller's own row: the id comes from the verified session, never from the form, and RLS plus the column
 * grants on `profile_details` are the final check. Nothing here reads or changes any other profile data.
 */
export async function saveProfileDetailsAction(formData: FormData): Promise<SaveDetailsResult> {
  const supabase = await createClient()
  const { data: claims, error: claimsError } = await supabase.auth.getClaims()
  const userId = claimsError ? null : claims?.claims.sub
  if (typeof userId !== 'string' || userId.length === 0) return { ok: false, message: 'Your session has ended. Please log in again.' }

  const raw: Record<string, string> = {}
  for (const key of FORM_KEYS) {
    const value = formData.get(key)
    raw[key] = typeof value === 'string' ? value : ''
  }
  const parsed = parseProfileDetails(raw)
  if (!parsed.ok) return { ok: false, message: parsed.message, field: parsed.field }

  // The name lives on `profiles` (the only column a person may edit there). It is optional in the form data so
  // other forms can reuse this action, but when it is sent it must be valid.
  const nameRaw = formData.get('full_name')
  let fullName: string | null = null
  if (typeof nameRaw === 'string') {
    const name = parseFullName(nameRaw)
    if (!name.ok) return { ok: false, message: name.message, field: 'full_name' }
    fullName = name.value
  }

  const row = {
    phone: parsed.values.phone,
    bio: parsed.values.bio,
    hostel_name: parsed.values.hostelName,
    city: parsed.values.city,
    area: parsed.values.area,
    food_preference: parsed.values.foodPreference,
  }

  if (fullName !== null) {
    const { error: nameError } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', userId)
    if (nameError) return { ok: false, message: 'We could not save your name. Please try again.' }
  }

  // Update first, insert when there is no row yet. (An upsert would try to rewrite user_id, which is not granted.)
  const { data: updated, error: updateError } = await supabase
    .from('profile_details')
    .update(row)
    .eq('user_id', userId)
    .select('user_id')
  if (updateError) return { ok: false, message: 'We could not save your details. Please try again.' }
  if (!updated || updated.length === 0) {
    const { error: insertError } = await supabase.from('profile_details').insert({ user_id: userId, ...row })
    if (insertError) return { ok: false, message: 'We could not save your details. Please try again.' }
  }

  revalidatePath('/student-dashboard', 'layout')
  revalidatePath('/owner-dashboard', 'layout')
  return { ok: true }
}
