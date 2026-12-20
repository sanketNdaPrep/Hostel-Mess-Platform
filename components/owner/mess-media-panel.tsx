'use client'

import { Images } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Section } from '@/components/owner/setup-shared'
import { CoverPhotoForm } from '@/components/owner/cover-photo-form'
import { GalleryPhotosForm } from '@/components/owner/gallery-photos-form'
import { DishLibraryForm } from '@/components/owner/dish-library-form'
import { WeeklyMenuEditor } from '@/components/owner/weekly-menu-editor'
import { PricingNoteForm } from '@/components/owner/pricing-note-form'
import type { MessMediaData } from '@/components/owner/mess-media-types'

export type { MessMediaData } from '@/components/owner/mess-media-types'

/** Pictures, menu and the meal-counting note for one mess. Everything here is optional. */
export function MessMediaPanel({ media }: { media: MessMediaData }) {
  return (
    <Card className="h-full border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Images className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="text-base font-bold tracking-tight text-slate-950">{media.messName}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {media.gallery.length} photos · {media.dishes.length} dish pictures · menu for {new Set(media.menu.map((entry) => entry.day)).size} of 7 days
          </p>
        </div>
      </div>
      <div className="space-y-3">
        <Section title="Cover picture" hint={media.coverUrl ? 'Added' : 'Not added yet'} open={false}>
          <CoverPhotoForm media={media} />
        </Section>
        <Section title="Kitchen and dining photos" hint={media.gallery.length + ' of 10'} open={false}>
          <GalleryPhotosForm media={media} />
        </Section>
        <Section title="Dish pictures" hint={media.dishes.length + (media.dishes.length === 1 ? ' picture' : ' pictures')} open={false}>
          <DishLibraryForm media={media} />
        </Section>
        <Section title="Weekly menu" hint="Breakfast, lunch and dinner for each day" open={media.menu.length === 0}>
          <WeeklyMenuEditor media={media} />
        </Section>
        <Section title="How we count meals" hint={media.pricingNote ? 'Added' : 'Not added yet'} open={false}>
          <PricingNoteForm media={media} />
        </Section>
      </div>
    </Card>
  )
}
