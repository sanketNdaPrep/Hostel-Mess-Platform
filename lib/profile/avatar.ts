// Where profile pictures live inside the PRIVATE `profile-pictures` bucket.
// Layout: {user_id}/avatar-{uuid}.webp|jpg. The first folder is always the account id, which is what the storage
// policies and the `profile_details_avatar_path_check` constraint rely on. These helpers only build and validate strings.

export const AVATAR_BUCKET = 'profile-pictures'

/** Longest edge of a stored picture, in pixels. Small on purpose: it is shown as a circle of at most 96 px. */
export const AVATAR_MAX_EDGE = 512

/** How long the signed link that shows the picture stays valid. */
export const AVATAR_SIGNED_URL_SECONDS = 60 * 60

export type AvatarExtension = 'webp' | 'jpg'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const FILE_NAME = /^avatar-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$/

export function isUuid(value: string): boolean {
  return UUID.test(value)
}

export function buildAvatarPath(userId: string, fileId: string, extension: AvatarExtension): string {
  return `${userId}/avatar-${fileId}.${extension}`
}

/** True when `path` is exactly one picture file directly inside this account's own folder. */
export function isOwnAvatarPath(path: unknown, userId: string): path is string {
  if (typeof path !== 'string' || !isUuid(userId)) return false
  const parts = path.split('/')
  return parts.length === 2 && parts[0] === userId && FILE_NAME.test(parts[1] ?? '')
}
