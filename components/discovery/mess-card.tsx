'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, Leaf, MapPin, ShieldCheck, Star, Utensils } from 'lucide-react'
import { MessCheckoutDialog } from '@/components/discovery/mess-checkout-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { foodBadgeVariant, foodLabel, formatInr } from '@/lib/discovery/format'
import { canOptimizeImage } from '@/lib/discovery/images'
import { getMessTrust } from '@/lib/discovery/trust'
import type { DiscoveryMess } from '@/lib/discovery/types'

export function MessCard({ mess }: { mess: DiscoveryMess }) {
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

  return (
    <motion.article
      className="h-full"
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.995 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <Card className="group h-full overflow-hidden border-slate-200/80 bg-white transition-shadow duration-200 hover:shadow-xl hover:shadow-slate-900/5 motion-preset-fade motion-duration-200">
        <Link href={detailHref} aria-label={'View menu and details of ' + mess.name} tabIndex={-1} className="relative block aspect-[16/9] overflow-hidden bg-gradient-to-br from-emerald-100 via-orange-50 to-slate-100">
          {mess.coverImageUrl ? (
            <Image
              src={mess.coverImageUrl}
              alt={mess.name + ' cover'}
              fill
              unoptimized={!canOptimizeImage(mess.coverImageUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-emerald-900/65">
              <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/70 bg-white/70 shadow-sm">
                <Utensils aria-hidden="true" className="h-6 w-6" />
              </div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                Mess cover image
              </span>
            </div>
          )}
          <div className="absolute left-4 top-4">
            <Badge variant={foodBadgeVariant(mess.foodType)}>
              {mess.foodType === 'veg' ? <Leaf className="h-3 w-3" aria-hidden="true" /> : null}
              {foodLabel(mess.foodType)}
            </Badge>
          </div>
          {mess.distanceKm !== null ? (
            <div className="absolute right-4 top-4">
              <Badge variant="outline" className="border-white/70 bg-white/90 text-slate-700 shadow-sm">
                {mess.distanceKm.toFixed(1)} km away
              </Badge>
            </div>
          ) : null}
        </Link>

        <div className="space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <h2 className="line-clamp-1 text-lg font-bold tracking-tight text-slate-900">
              <Link href={detailHref} className="no-underline hover:underline">
                {mess.name}
              </Link>
            </h2>
            <p className="flex min-h-5 items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="line-clamp-1">{place || 'Location not added yet'}</span>
            </p>
            <p className="line-clamp-2 min-h-10 text-sm leading-5 text-slate-600">
              {mess.description || 'Meal details and menu information will be added by the mess owner.'}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.13em] text-slate-400">
                Starting price
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {mess.startingPriceMinor === null
                  ? 'Price not listed'
                  : 'From ' + formatInr(mess.startingPriceMinor)}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-xs font-medium text-slate-500">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{mess.reviewCount > 0 && mess.averageRating !== null ? mess.averageRating.toFixed(1) + ' ★ (' + mess.reviewCount + ')' : 'No ratings yet'}</span>
              {trust === 'verified' ? <Badge variant="success"><ShieldCheck className="h-3 w-3" aria-hidden="true" />Verified</Badge> : null}
              {trust === 'new' ? <Badge variant="outline">New</Badge> : null}
            </div>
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
              <p className="flex items-center justify-center rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
                No active plans
              </p>
            )}
          </div>
        </div>
      </Card>

      <MessCheckoutDialog key={checkoutKey} mess={mess} open={checkoutOpen} onOpenChange={setCheckoutOpen} />
    </motion.article>
  )
}
