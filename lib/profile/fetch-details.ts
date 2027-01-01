import type { createClient } from '@/utils/supabase/server'
import { AVATAR_BUCKET, AVATAR_SIGNED_URL_SECONDS, isOwnAvatarPath } from '@/lib/profile/avatar'
import { EMPTY_PROFILE_DETAILS, isFoodPreference, type ProfileDetails } from '@/lib/profile/details'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

export type ProfileDetailsResult = {
  details: ProfileDetails
  /** Short-lived signed link to the person's own picture, or null when there is none (or it could not be signed). */
  avatarUrl: string | null
  error: boolean
}

/**
 * Reads the signed-in person's own optional details with their own session (RLS allows only their own row).
 * No row yet is normal and gives empty details; a failed read is reported as `error`, never as "empty".
 */
export async function fetchProfileDetails(supabase: ServerSupabaseClient, userId: string): Promise<ProfileDetailsResult> {
  const { data, error } = await supabase
    .from('profile_details')
    .select('phone, bio, hostel_name, city, area, food_preference, avatar_path')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) return { details: EMPTY_PROFILE_DETAILS, avatarUrl: null, error: true }
  if (!data) return { details: EMPTY_PROFILE_DETAILS, avatarUrl: null, error: false }
  let avatarUrl: string | null = null
  if (isOwnAvatarPath(data.avatar_path, userId)) {
    // A picture that cannot be signed just shows the initial letter instead; it never breaks the page.
    const { data: signed } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(data.avatar_path, AVATAR_SIGNED_URL_SECONDS)
    avatarUrl = signed?.signedUrl ?? null
  }
  return {
    details: {
      phone: data.phone,
      bio: data.bio,
      hostelName: data.hostel_name,
      city: data.city,
      area: data.area,
      foodPreference: data.food_preference && isFoodPreference(data.food_preference) ? data.food_preference : null,
    },
    avatarUrl,
    error: false,
  }
}
