'use client'

import type { FormEvent } from 'react'
import { LoaderCircle, Upload } from 'lucide-react'
import { deleteDishPhoto, saveDishPhoto } from '@/app/owner-dashboard/photo-actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Feedback } from '@/components/owner/setup-shared'
import { PictureTile } from '@/components/owner/picture-tile'
import { uploadMessPicture, usePictureTask } from '@/components/owner/picture-upload'
import { MAX_DISH_PHOTOS, type MessMediaData } from '@/components/owner/mess-media-types'
import { DISH_MAX_EDGE } from '@/lib/images/resize-plan'
import { MAX_DISH_NAME_LENGTH } from '@/lib/menu/dish-name'

const FILE_CLASS =
  'block w-full text-sm text-slate-700 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-4 file:text-sm file:font-semibold file:text-primary'

export function DishLibraryForm({ media }: { media: MessMediaData }) {
  const { busy, result, run } = usePictureTask()
  const full = media.dishes.length >= MAX_DISH_PHOTOS
  const id = (name: string) => name + '-' + media.messId

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('picture')
    const name = String(data.get('dish_name') ?? '')
    if (!(file instanceof File) || file.size === 0) return
    const ok = await run(async () => {
      const path = await uploadMessPicture(file, media.messId, 'dishes', DISH_MAX_EDGE)
      const formData = new FormData()
      formData.set('mess_id', media.messId)
      formData.set('path', path)
      formData.set('dish_name', name)
      return saveDishPhoto(formData)
    })
    if (ok) form.reset()
  }

  async function onDelete(photoId: string) {
    if (!window.confirm('Delete this dish picture?')) return
    await run(() => {
      const formData = new FormData()
      formData.set('photo_id', photoId)
      return deleteDishPhoto(formData)
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Add a picture once and it appears everywhere that dish is on your menu. The match is by name, ignoring capital letters, extra spaces and punctuation
        (&ldquo;Chole  Bhature&rdquo; and &ldquo;chole-bhature&rdquo; are the same dish). A dish without a picture is shown as text, which is fine.
      </p>

      {media.dishes.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {media.dishes.map((dish) => (
            <PictureTile key={dish.id} url={dish.url} alt={dish.name} title={dish.name} deleting={busy} onDelete={() => onDelete(dish.id)} />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No dish pictures yet. This is optional.</p>
      )}

      {full ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">You have reached {MAX_DISH_PHOTOS} dish pictures. Delete one to add another.</p>
      ) : (
        <form className="space-y-3 rounded-xl border border-slate-200 p-3" onSubmit={onSubmit}>
          <div>
            <label htmlFor={id('dish_name')} className="mb-1.5 block text-sm font-semibold text-slate-700">Dish name</label>
            <Input id={id('dish_name')} name="dish_name" required maxLength={MAX_DISH_NAME_LENGTH} placeholder="e.g. Chole Bhature" autoComplete="off" />
          </div>
          <div>
            <label htmlFor={id('dish_picture')} className="mb-1.5 block text-sm font-semibold text-slate-700">Picture of the dish</label>
            <input id={id('dish_picture')} name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className={FILE_CLASS} />
          </div>
          <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={busy}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {busy ? 'Uploading…' : 'Save dish picture'}
          </Button>
        </form>
      )}
      <Feedback result={result} />
    </div>
  )
}
