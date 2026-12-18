const SUPABASE_PUBLIC_STORAGE_PATH = '/storage/v1/object/public/'

/**
 * True only for public files in this project's own Supabase Storage.
 * Those hosts are allow-listed in `next.config.ts`, so `next/image` can resize them.
 * Any other https address (owners may paste one as a cover image) must be shown
 * as-is with `unoptimized`, otherwise `next/image` would reject it with an error.
 */
export function canOptimizeImage(url: string, supabaseUrl: string | undefined): boolean {
  if (!supabaseUrl) return false
  try {
    const image = new URL(url)
    const storage = new URL(supabaseUrl)
    return (
      image.protocol === 'https:' &&
      storage.protocol === 'https:' &&
      image.host === storage.host &&
      image.pathname.startsWith(SUPABASE_PUBLIC_STORAGE_PATH) &&
      image.search === ''
    )
  } catch {
    return false
  }
}
