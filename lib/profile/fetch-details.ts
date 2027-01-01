import type { createClient } from '@/utils/supabase/server'
import { EMPTY_PROFILE_DETAILS, isFoodPreference, type ProfileDetails } from '@/lib/profile/details'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

export type ProfileDetailsResult = { details: ProfileDetails; error: boolean }

/**
 * Reads the signed-in person's own optional details with their own session (RLS allows only their own row).
 * No row yet is normal and gives empty details; a failed read is reported as `error`, never as "empty".
 */
export async function fetchProfileDetails(supabase: ServerSupabaseClient, userId: string): Promise<ProfileDetailsResult> {
  const { data, error } = await supabase
    .from('profile_details')
    .select('phone, bio, hostel_name, city, area, food_preference')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) return { details: EMPTY_PROFILE_DETAILS, error: true }
  if (!data) return { details: EMPTY_PROFILE_DETAILS, error: false }
  return {
    details: {
      phone: data.phone,
      bio: data.bio,
      hostelName: data.hostel_name,
      city: data.city,
      area: data.area,
      foodPreference: data.food_preference && isFoodPreference(data.food_preference) ? data.food_preference : null,
    },
    error: false,
  }
}
