'use client'

import type { FormEvent } from 'react'
import { LoaderCircle, Upload } from 'lucide-react'
import { addGalleryPhoto, deleteGalleryPhoto } from '@/app/owner-dashboard/photo-actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Feedback, selectClass } from '@/components/owner/setup-shared'
import { PictureTile } from '@/components/owner/picture-tile'
import { uploadMessPicture, usePictureTask } from '@/components/owner/picture-upload'
import { KIND_LABELS, MAX_GALLERY_PHOTOS, type MessMediaData } from '@/components/owner/mess-media-types'
import { GALLERY_MAX_EDGE } from '@/lib/images/resize-plan'

const FILE_CLASS =
  'block w-full text-sm text-slate-700 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-4 file:text-sm file:font-semibold file:text-primary'

export function GalleryPhotosForm({ media }: { media: MessMediaData }) {
  const { busy, result, run } = usePictureTask()
  const full = media.gallery.length >= MAX_GALLERY_PHOTOS
  const id = (name: string) => name + '-' + media.messId

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('picture')
    if (!(file instanceof File) || file.size === 0) return
    const ok = await run(async () => {
      const path = await uploadMessPicture(file, media.messId, 'gallery', GALLERY_MAX_EDGE)
      const formData = new FormData()
      formData.set('mess_id', media.messId)
      formData.set('path', path)
      formData.set('kind', String(data.get('kind') ?? 'kitchen'))
      formData.set('caption', String(data.get('caption') ?? ''))
      return addGalleryPhoto(formData)
    })
    if (ok) form.reset()
  }

  async function onDelete(photoId: string) {
    if (!window.confirm('Delete this photo?')) return
    await run(() => {
      const formData = new FormData()
      formData.set('photo_id', photoId)
      return deleteGalleryPhoto(formData)
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Show students your kitchen and dining area. Up to {MAX_GALLERY_PHOTOS} photos ({media.gallery.length} added).</p>

      {media.gallery.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.gallery.map((photo) => (
            <PictureTile
              key={photo.id}
              url={photo.url}
              alt={photo.caption ?? KIND_LABELS[photo.kind] ?? 'Mess photo'}
              title={KIND_LABELS[photo.kind] ?? 'Photo'}
              subtitle={photo.caption}
              deleting={busy}
              onDelete={() => onDelete(photo.id)}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No photos yet. This is optional.</p>
      )}

      {full ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">You have reached {MAX_GALLERY_PHOTOS} photos. Delete one to add another.</p>
      ) : (
        <form className="space-y-3 rounded-xl border border-slate-200 p-3" onSubmit={onSubmit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={id('kind')} className="mb-1.5 block text-sm font-semibold text-slate-700">What is it?</label>
              <select id={id('kind')} name="kind" defaultValue="kitchen" className={selectClass}>
                <option value="kitchen">Kitchen</option>
                <option value="dining">Dining area</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor={id('caption')} className="mb-1.5 block text-sm font-semibold text-slate-700">Caption <span className="font-normal text-slate-400">(optional)</span></label>
              <Input id={id('caption')} name="caption" maxLength={120} placeholder="e.g. Fresh rotis every day" />
            </div>
          </div>
          <div>
            <label htmlFor={id('picture')} className="mb-1.5 block text-sm font-semibold text-slate-700">Photo</label>
            <input id={id('picture')} name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className={FILE_CLASS} />
          </div>
          <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={busy}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'Uploading…' : 'Upload photo'}
          </Button>
        </form>
      )}
      <Feedback result={result} />
    </div>
  )
}
