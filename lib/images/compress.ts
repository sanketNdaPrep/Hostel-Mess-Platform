// Browser-only: shrinks and re-encodes a chosen picture before it is uploaded.
// Never import this from a Server Component or Server Action.

import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, QUALITY_STEPS, planResize } from '@/lib/images/resize-plan'

export type CompressedImage = { blob: Blob; extension: 'webp' | 'jpg'; contentType: 'image/webp' | 'image/jpeg' }

export class ImageError extends Error {}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
    } catch {
      // fall through to the <img> route below
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new ImageError('That file could not be read as a picture. Try a JPG, PNG or WebP photo.')
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** Resizes to fit `maxEdge` and encodes as WebP (JPEG where the browser cannot write WebP) under the upload limit. */
export async function compressImage(file: File, maxEdge: number): Promise<CompressedImage> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new ImageError('Choose a JPG, PNG or WebP picture.')
  }
  const decoded = await decode(file)
  try {
    const size = planResize(decoded.width, decoded.height, maxEdge)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) throw new ImageError('This browser cannot prepare the picture. Try another browser.')
    // Transparent PNGs would turn black when saved as JPEG, so paint a white background first.
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size.width, size.height)
    context.drawImage(decoded.source, 0, 0, size.width, size.height)

    for (const type of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of QUALITY_STEPS) {
        const blob = await toBlob(canvas, type, quality)
        // A browser that cannot write WebP silently returns a PNG: skip to JPEG in that case.
        if (!blob || blob.type !== type) break
        if (blob.size <= MAX_UPLOAD_BYTES) {
          return { blob, extension: type === 'image/webp' ? 'webp' : 'jpg', contentType: type }
        }
      }
    }
    throw new ImageError('The picture is still too large after shrinking. Try a smaller photo.')
  } finally {
    decoded.release()
  }
}
