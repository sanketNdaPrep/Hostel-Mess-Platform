'use server'

import { revalidatePath } from 'next/cache'
import { AVATAR_BUCKET, isOwnAvatarPath } from '@/lib/profile/avatar'
import { createClient } from '@/utils/supabase/server'

export type AvatarResult = { ok: true } | { ok: false; message: string }

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

async function signedInUserId(supabase: ServerSupabaseClient): Promise<string | null> {
  const { data, error } = await supabase.auth.getClaims()
  const sub = error ? null : data?.claims.sub
  return typeof sub === 'string' && sub.length > 0 ? sub : null
}

/** Best effort: a leftover file is harmless (private, in the person's own folder), so failures are ignored. */
async function removeFile(supabase: ServerSupabaseClient, path: string | null | undefined): Promise<void> {
  if (!path) return
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([path])
  } catch {
    // ignore
  }
}

/**
 * Records a picture the browser has just uploaded to the person's own folder as their current profile picture.
 * The id comes from the verified session; the path must be one file in that folder and must really exist
 * (the signed link only works for a file the person can read). RLS, the column grants and the path check
 * constraint on `profile_details` are the final guard. The previous file is removed afterwards.
 */
export async function setAvatarAction(path: unknown): Promise<AvatarResult> {
  const supabase = await createClient()
  const userId = await signedInUserId(supabase)
  if (!userId) return { ok: false, message: 'Your session has ended. Please log in again.' }
  if (!isOwnAvatarPath(path, userId)) return { ok: false, message: 'That picture could not be used. Please choose it again.' }

  const { data: signed, error: signError } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(path, 60)
  if (signError || !signed) return { ok: false, message: 'We could not find the uploaded picture. Please try again.' }

  const { data: current, error: readError } = await supabase
    .from('profile_details')
    .select('avatar_path')
    .eq('user_id', userId)
    .maybeSingle()
  if (readError) {
    await removeFile(supabase, path)
    return { ok: false, message: 'We could not save your picture. Please try again.' }
  }
  const previous = current?.avatar_path ?? null

  // Update first, insert when there is no row yet (an upsert would try to rewrite user_id, which is not granted).
  const { data: updated, error: updateError } = await supabase
    .from('profile_details')
    .update({ avatar_path: path })
    .eq('user_id', userId)
    .select('user_id')
  let saved = !updateError && updated !== null && updated.length > 0
  if (!updateError && !saved) {
    const { error: insertError } = await supabase.from('profile_details').insert({ user_id: userId, avatar_path: path })
    saved = !insertError
  }
  if (!saved) {
    await removeFile(supabase, path)
    return { ok: false, message: 'We could not save your picture. Please try again.' }
  }

  if (previous && previous !== path) await removeFile(supabase, previous)
  revalidatePath('/student-dashboard', 'layout')
  revalidatePath('/owner-dashboard', 'layout')
  return { ok: true }
}

/** Clears the profile picture: the row is changed first, then the file is removed best-effort. */
export async function removeAvatarAction(): Promise<AvatarResult> {
  const supabase = await createClient()
  const userId = await signedInUserId(supabase)
  if (!userId) return { ok: false, message: 'Your session has ended. Please log in again.' }

  const { data: current, error: readError } = await supabase
    .from('profile_details')
    .select('avatar_path')
    .eq('user_id', userId)
    .maybeSingle()
  if (readError) return { ok: false, message: 'We could not remove your picture. Please try again.' }
  const previous = current?.avatar_path ?? null
  if (!previous) return { ok: true }

  const { error: updateError } = await supabase.from('profile_details').update({ avatar_path: null }).eq('user_id', userId)
  if (updateError) return { ok: false, message: 'We could not remove your picture. Please try again.' }

  if (isOwnAvatarPath(previous, userId)) await removeFile(supabase, previous)
  revalidatePath('/student-dashboard', 'layout')
  revalidatePath('/owner-dashboard', 'layout')
  return { ok: true }
}
