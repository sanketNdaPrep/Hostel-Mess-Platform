'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { removeAvatarAction, setAvatarAction } from '@/app/profile-picture-actions'
import { compressImage, ImageError } from '@/lib/images/compress'
import { AVATAR_BUCKET, AVATAR_MAX_EDGE, buildAvatarPath } from '@/lib/profile/avatar'
import { createClient } from '@/utils/supabase/client'

const BUTTON =
  'inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:pointer-events-none disabled:opacity-60'

type Status = { tone: 'ok' | 'error'; text: string } | null

/**
 * "Add photo" / "Change photo" and "Remove" for the person's own profile picture, shown on the dark identity card.
 * The browser shrinks the picture, uploads it to the person's own folder of the private bucket (storage policies
 * decide who may write where), then a Server Action records it. The page is refreshed afterwards to show it.
 */
export function AvatarControls({ userId, hasPicture }: { userId: string; hasPicture: boolean }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)
  const [status, setStatus] = useState<Status>(null)

  async function onFileChosen(file: File | undefined) {
    if (!file) return
    setBusy('upload')
    setStatus(null)
    const supabase = createClient()
    let uploadedPath: string | null = null
    try {
      const compressed = await compressImage(file, AVATAR_MAX_EDGE)
      const path = buildAvatarPath(userId, crypto.randomUUID(), compressed.extension)
      const { error } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, compressed.blob, { contentType: compressed.contentType, upsert: false })
      if (error) throw new Error('The picture could not be uploaded. Check your connection and try again.')
      uploadedPath = path
      const result = await setAvatarAction(path)
      if (!result.ok) throw new Error(result.message)
      setStatus({ tone: 'ok', text: 'Picture saved.' })
      router.refresh()
    } catch (error) {
      if (uploadedPath) {
        // The Server Action already tries to clean up; this covers a failure before or after it ran.
        void supabase.storage.from(AVATAR_BUCKET).remove([uploadedPath])
      }
      const text = error instanceof ImageError || error instanceof Error ? error.message : 'Something went wrong. Please try again.'
      setStatus({ tone: 'error', text })
    } finally {
      setBusy(null)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function onRemove() {
    setBusy('remove')
    setStatus(null)
    try {
      const result = await removeAvatarAction()
      if (!result.ok) {
        setStatus({ tone: 'error', text: result.message })
        return
      }
      setStatus({ tone: 'ok', text: 'Picture removed.' })
      router.refresh()
    } catch {
      setStatus({ tone: 'error', text: 'Something went wrong. Please try again.' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-3 grid gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void onFileChosen(event.target.files?.[0])}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => inputRef.current?.click()}>
          {busy === 'upload' ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
          {busy === 'upload' ? 'Saving…' : hasPicture ? 'Change photo' : 'Add photo'}
        </button>
        {hasPicture ? (
          <button type="button" className={BUTTON} disabled={busy !== null} onClick={() => void onRemove()}>
            {busy === 'remove' ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {busy === 'remove' ? 'Removing…' : 'Remove'}
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className={status?.tone === 'error' ? 'text-sm text-turmeric-200' : 'text-sm text-white/80'}>
        {status?.text ?? ''}
      </p>
      <p className="text-xs text-white/60">Only you can see your picture. JPG, PNG or WebP.</p>
    </div>
  )
}
