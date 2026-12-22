'use client'

import { Save } from 'lucide-react'
import { savePricingNote } from '@/app/owner-dashboard/photo-actions'
import { Button } from '@/components/ui/button'
import { Feedback, selectClass, useActionForm } from '@/components/owner/setup-shared'
import type { MessMediaData } from '@/components/owner/mess-media-types'

export function PricingNoteForm({ media }: { media: MessMediaData }) {
  const { saving, result, submit } = useActionForm(savePricingNote)
  const id = 'pricing-note-' + media.messId
  return (
    <form className="space-y-3" onSubmit={submit}>
      <input type="hidden" name="mess_id" value={media.messId} />
      <p className="text-sm text-stone-600">
        Explain in your own words how meals are counted, so students know what they pay for. Students also see each plan&rsquo;s price per meal, worked out from the plan price.
      </p>
      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-stone-700">How we count meals <span className="font-normal text-stone-400">(optional)</span></label>
        <textarea
          id={id}
          name="pricing_note"
          rows={4}
          maxLength={500}
          defaultValue={media.pricingNote}
          className={selectClass + ' h-auto'}
          placeholder="e.g. A monthly plan is 60 meals. Each meal you pause moves your end date forward, so you never lose a paid meal."
        />
      </div>
      <Feedback result={result} />
      <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={saving}>
        <Save className="h-4 w-4" aria-hidden="true" />
        {saving ? 'Saving…' : 'Save note'}
      </Button>
    </form>
  )
}
