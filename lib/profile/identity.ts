/** Small, pure helpers for how a person is shown in the profile button and menu. */

/** One uppercase letter for the round profile button; "?" when there is no usable name. */
export function profileInitial(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim()
  if (!trimmed) return '?'
  // Array.from keeps a letter outside the basic plane (or an emoji) in one piece.
  const first = Array.from(trimmed)[0] ?? '?'
  return first.toUpperCase()
}

/** Name shown in the menu: trimmed and collapsed to single spaces, with a neutral fallback. */
export function profileDisplayName(name: string | null | undefined): string {
  const cleaned = (name ?? '').trim().replace(/\s+/g, ' ')
  return cleaned || 'Your account'
}

export type ProfileRole = 'student' | 'owner'

export const PROFILE_ROLE_LABEL: Record<ProfileRole, string> = {
  student: 'Student',
  owner: 'Mess owner',
}
