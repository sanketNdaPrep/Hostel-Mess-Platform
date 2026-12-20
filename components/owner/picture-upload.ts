'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { compressImage, ImageError } from '@/lib/images/compress'
import { MESS_PHOTOS_BUCKET, buildMessPhotoPath, type MessPhotoFolder } from '@/lib/menu/storage-paths'
import { createClient } from '@/utils/supabase/client'
import type { ActionResult } from '@/components/owner/setup-shared'

class UploadError extends Error {}

/**
 * Shrinks the chosen picture in the browser and stores it in the owner's own folder of the public
 * `mess-photos` bucket. Returns the storage path; the caller then records it with a Server Action.
 * Storage policies (not this code) decide who may write to which folder.
 */
export async function uploadMessPicture(file: File, messId: string, folder: MessPhotoFolder, maxEdge: number): Promise<string> {
  const compressed = await compressImage(file, maxEdge)
  const path = buildMessPhotoPath(messId, folder, crypto.randomUUID(), compressed.extension)
  const { error } = await createClient()
    .storage.from(MESS_PHOTOS_BUCKET)
    .upload(path, compressed.blob, { cacheControl: '31536000', contentType: compressed.contentType, upsert: false })
  if (error) throw new UploadError('The picture could not be uploaded. Check your connection and try again.')
  return path
}

function describeError(error: unknown): string {
  if (error instanceof ImageError || error instanceof UploadError) return error.message
  return 'Something went wrong. Please try again.'
}

/** Busy flag, result message and a page refresh after success, for any upload or picture change. */
export function usePictureTask() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ActionResult | null>(null)

  async function run(task: () => Promise<ActionResult>): Promise<boolean> {
    setBusy(true)
    setResult(null)
    try {
      const outcome = await task()
      setResult(outcome)
      if (outcome.success) router.refresh()
      return outcome.success
    } catch (error) {
      setResult({ success: false, message: describeError(error) })
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, result, run }
}
