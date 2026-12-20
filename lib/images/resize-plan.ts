// Sizing rules for owner pictures. Photos are shrunk in the browser before upload so a 12 MB camera
// photo becomes a few hundred KB. This file is pure (no browser APIs) so the maths can be tested.

export const COVER_MAX_EDGE = 1600
export const GALLERY_MAX_EDGE = 1600
export const DISH_MAX_EDGE = 1000

/** Matches the storage bucket limit (3 MB). */
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024

/** Quality steps tried in order until the file fits `MAX_UPLOAD_BYTES`. */
export const QUALITY_STEPS: readonly number[] = [0.85, 0.75, 0.65, 0.5, 0.4]

export const ACCEPTED_IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']

export type Size = { width: number; height: number }

/** Fits the picture inside `maxEdge` on its longest side, keeps the shape and never enlarges it. */
export function planResize(width: number, height: number, maxEdge: number): Size {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new RangeError('Image size must be positive.')
  }
  const longest = Math.max(width, height)
  if (longest <= maxEdge) return { width: Math.round(width), height: Math.round(height) }
  const scale = maxEdge / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}
