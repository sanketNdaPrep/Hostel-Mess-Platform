// Where mess pictures live inside the public `mess-photos` bucket.
// Layout: {mess_id}/cover|gallery|dishes/{file}. The first folder is always the mess id, which is what the
// storage policies and the table check constraints rely on. These helpers only build and validate strings.

export const MESS_PHOTOS_BUCKET = 'mess-photos'

export type MessPhotoFolder = 'cover' | 'gallery' | 'dishes'

const FILE_NAME = /^[A-Za-z0-9._-]{1,100}$/

export function buildMessPhotoPath(messId: string, folder: MessPhotoFolder, fileId: string, extension: string): string {
  return `${messId}/${folder}/${fileId}.${extension}`
}

/** True when `path` is a file directly inside this mess's own folder of the given kind. */
export function isOwnMessPhotoPath(path: string, messId: string, folder: MessPhotoFolder): boolean {
  const prefix = `${messId}/${folder}/`
  if (!path.startsWith(prefix)) return false
  const file = path.slice(prefix.length)
  return FILE_NAME.test(file) && !file.includes('..')
}

function storageOrigin(supabaseUrl: string): string | null {
  try {
    const url = new URL(supabaseUrl)
    return url.protocol === 'https:' || url.hostname === 'localhost' ? url.origin : null
  } catch {
    return null
  }
}

/** Public address of a stored picture. Built on the server from the project URL, never taken from the browser. */
export function messPhotoPublicUrl(supabaseUrl: string | undefined, path: string): string | null {
  if (!supabaseUrl) return null
  const origin = storageOrigin(supabaseUrl)
  if (!origin) return null
  return `${origin}/storage/v1/object/public/${MESS_PHOTOS_BUCKET}/${path}`
}

/** The storage path behind a public address of this project's mess-photos bucket, or null for any other address. */
export function messPhotoPathFromPublicUrl(url: string | null | undefined, supabaseUrl: string | undefined): string | null {
  if (!url || !supabaseUrl) return null
  const origin = storageOrigin(supabaseUrl)
  if (!origin) return null
  const prefix = `${origin}/storage/v1/object/public/${MESS_PHOTOS_BUCKET}/`
  return url.startsWith(prefix) && !url.includes('?') ? url.slice(prefix.length) : null
}
