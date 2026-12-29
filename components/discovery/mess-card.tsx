'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, MapPin, Star } from 'lucide-react'
import { MessCheckoutDialog } from '@/components/discovery/mess-checkout-dialog'
import { DietPill } from '@/components/discovery/diet-mark'
import { TrustBadge } from '@/components/discovery/trust-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatInr } from '@/lib/discovery/format'
import { staggerClass } from '@/lib/motion'
import { canOptimizeImage } from '@/lib/discovery/images'
import { getMessTrust } from '@/lib/discovery/trust'
import type { DiscoveryMess } from '@/lib/discovery/types'

/** `index` only sets how long the card waits before fading in, so a row of cards arrives one by one. */
export function MessCard({ mess, index = 0 }: { mess: DiscoveryMess; index?: number }) {
  const trust = getMessTrust({ reviewCount: mess.reviewCount, averageRating: mess.averageRating })
  const shouldReduceMotion = useReducedMotion() !== false
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  // A new key remounts the dialog so each opening starts with a clean plan choice and no old result.
  const [checkoutKey, setCheckoutKey] = useState(0)
  const detailHref = '/student-dashboard/mess/' + mess.id
  const place = [mess.location, mess.city, mess.state]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')

  function openCheckout() {
    setCheckoutKey((current) => current + 1)
    setCheckoutOpen(true)
  }

  const ratingText =
    mess.reviewCount > 0 && mess.averageRating !== null
      ? mess.averageRating.toFixed(1) + ' (' + mess.reviewCount + (mess.reviewCount === 1 ? ' review)' : ' reviews)')
      : 'No ratings yet'

  return (
    <motion.article
      className="h-full"
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.995 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <Card className={'group flex h-full flex-col overflow-hidden rounded-[28px] border-warmborder bg-white shadow-card transition-shadow duration-200 hover:shadow-card-hover motion-preset-fade motion-duration-300 ' + staggerClass(index)}>
        <Link
          href={detailHref}
          aria-label={'View menu and details of ' + mess.name}
          tabIndex={-1}
          className="relative block h-40 shrink-0 overflow-hidden bg-ink-900"
        >
          {mess.coverImageUrl ? (
            <>
              <Image
                src={mess.coverImageUrl}
                alt={mess.name + ' cover'}
                fill
                unoptimized={!canOptimizeImage(mess.coverImageUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)}
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/25 to-transparent" />
            </>
          ) : (
            <span
              aria-hidden="true"
              className="absolute -bottom-9 right-3 select-none font-display text-[150px] font-extrabold leading-none text-stone-800"
            >
              {mess.name.trim().charAt(0).toUpperCase()}
            </span>
          )}
          <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
            <DietPill foodType={mess.foodType} />
            <TrustBadge trust={trust} />
          </div>
          <p className="absolute inset-x-4 bottom-4 line-clamp-1 font-display text-[22px] font-extrabold leading-tight tracking-tight text-white">
            {mess.name}
          </p>
        </Link>

        <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
          <div className="space-y-2.5">
            <h2 className="sr-only">
              <Link href={detailHref}>{mess.name}</Link>
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-ink-700">
              <span className="flex min-w-0 items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span className="line-clamp-1">{place || 'Location not added yet'}</span>
              </span>
              {mess.distanceKm !== null ? (
                <span className="font-semibold text-ink-950">{mess.distanceKm.toFixed(1)} km away</span>
              ) : null}
              <span className="flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-turmeric-700 text-turmeric-700" aria-hidden="true" />
                {ratingText}
              </span>
            </div>
            <p className="line-clamp-2 min-h-10 text-sm leading-5 text-stone-600">
              {mess.description || 'Meal details and menu information will be added by the mess owner.'}
            </p>
          </div>

          <div className="mt-auto border-t border-warmborder pt-4">
            <p className="text-xs text-ink-500">Starting price</p>
            {mess.startingPriceMinor === null ? (
              <p className="mt-0.5 flex min-h-8 items-center text-sm font-medium text-ink-500">Not listed yet</p>
            ) : (
              <p className="mt-0.5 font-display text-2xl font-extrabold tracking-tight tabular-nums text-ink-950">
                {'From ' + formatInr(mess.startingPriceMinor)}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link href={detailHref} className={buttonVariants({ variant: 'outline' }) + ' no-underline'}>
              Menu and details
            </Link>
            {mess.plans.length > 0 ? (
              <Button onClick={openCheckout}>
                Subscribe <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <p className="flex items-center justify-center px-1 text-center text-sm text-ink-500">No plans yet</p>
            )}
          </div>
        </div>
      </Card>

      <MessCheckoutDialog key={checkoutKey} mess={mess} open={checkoutOpen} onOpenChange={setCheckoutOpen} />
    </motion.article>
  )
}
