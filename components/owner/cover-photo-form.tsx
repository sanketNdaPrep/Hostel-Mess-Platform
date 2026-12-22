'use client'

import type { ChangeEvent } from 'react'
import Image from 'next/image'
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { removeMessCover, saveMessCover } from '@/app/owner-dashboard/photo-actions'
import { Button } from '@/components/ui/button'
import { Feedback } from '@/components/owner/setup-shared'
import { uploadMessPicture, usePictureTask } from '@/components/owner/picture-upload'
import type { MessMediaData } from '@/components/owner/mess-media-types'
import { canOptimizeImage } from '@/lib/discovery/images'
import { COVER_MAX_EDGE } from '@/lib/images/resize-plan'

const ACCEPT = 'image/jpeg,image/png,image/webp'

export function CoverPhotoForm({ media }: { media: MessMediaData }) {
  const { busy, result, run } = usePictureTask()
  const inputId = 'cover-file-' + media.messId

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    await run(async () => {
      const path = await uploadMessPicture(file, media.messId, 'cover', COVER_MAX_EDGE)
      const formData = new FormData()
      formData.set('mess_id', media.messId)
      formData.set('path', path)
      return saveMessCover(formData)
    })
    input.value = ''
  }

  async function onRemove() {
    if (!window.confirm('Remove the cover picture? Students will see a plain card instead.')) return
    await run(() => {
      const formData = new FormData()
      formData.set('mess_id', media.messId)
      return removeMessCover(formData)
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-600">The first picture students see on your card. A bright photo of your food or dining area works best.</p>
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-dashed border-stone-300 bg-stone-50">
        {media.coverUrl ? (
          <Image
            src={media.coverUrl}
            alt={media.messName + ' cover'}
            fill
            sizes="(max-width: 768px) 100vw, 480px"
            unoptimized={!canOptimizeImage(media.coverUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)}
            className="object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center px-4 text-center text-sm text-stone-500">
            <span>
              <ImagePlus className="mx-auto mb-2 h-6 w-6 text-stone-400" aria-hidden="true" />
              No cover picture yet. This is optional.
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className={
            'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ' +
            (busy ? 'pointer-events-none opacity-60' : '')
          }
        >
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />}
          {busy ? 'Uploading…' : media.coverUrl ? 'Change cover picture' : 'Choose cover picture'}
        </label>
        <input id={inputId} type="file" accept={ACCEPT} className="sr-only" disabled={busy} onChange={onPick} />
        {media.coverUrl ? (
          <Button type="button" variant="outline" className="min-h-11 text-rose-700" disabled={busy} onClick={onRemove}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>
      <Feedback result={result} />
    </div>
  )
}
