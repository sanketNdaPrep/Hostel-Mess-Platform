'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowUpRight,
  Leaf,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Utensils,
} from 'lucide-react'
import { signOutAction } from '@/app/auth/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

type FoodType = 'veg' | 'non_veg' | 'both' | null
type FoodFilter = 'all' | 'veg' | 'non_veg'

export type DiscoveryMess = {
  id: string
  name: string
  description: string | null
  location: string | null
  city: string | null
  state: string | null
  foodType: FoodType
  coverImageUrl: string | null
  startingPriceMinor: number | null
}

type MessDiscoveryProps = {
  messes: DiscoveryMess[]
  maxPriceInr: number | null
  loadError?: boolean
  planWarning?: boolean
}

const foodFilters: Array<{ value: FoodFilter; label: string }> = [
  { value: 'all', label: 'All food' },
  { value: 'veg', label: 'Veg' },
  { value: 'non_veg', label: 'Non-veg' },
]

function formatInr(priceMinor: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(priceMinor / 100)
}

function foodLabel(foodType: FoodType) {
  if (foodType === 'veg') return 'Vegetarian'
  if (foodType === 'non_veg') return 'Non-vegetarian'
  if (foodType === 'both') return 'Veg & non-veg'
  return 'Diet not listed'
}

function foodBadgeVariant(foodType: FoodType): 'success' | 'danger' | 'muted' {
  if (foodType === 'veg') return 'success'
  if (foodType === 'non_veg') return 'danger'
  return 'muted'
}

function MessCard({ mess }: { mess: DiscoveryMess }) {
  const shouldReduceMotion = useReducedMotion() !== false
  const place = [mess.location, mess.city, mess.state]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')

  return (
    <motion.article
      className="h-full"
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.995 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <Card className="group h-full overflow-hidden border-slate-200/80 bg-white transition-shadow duration-200 hover:shadow-xl hover:shadow-slate-900/5">
        <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-emerald-100 via-teal-50 to-slate-100">
          {mess.coverImageUrl ? (
            <Image
              src={mess.coverImageUrl}
              alt={mess.name + ' cover'}
              fill
              unoptimized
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
          <div className="absolute right-4 top-4">
            <Badge variant="outline" className="border-white/70 bg-white/90 text-slate-700 shadow-sm">
              Approved
            </Badge>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <h2 className="line-clamp-1 text-lg font-bold tracking-tight text-slate-900">
              {mess.name}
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
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-500">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>No ratings yet</span>
            </div>
          </div>
        </div>
      </Card>
    </motion.article>
  )
}

export function MessDiscovery({
  messes,
  maxPriceInr,
  loadError = false,
  planWarning = false,
}: MessDiscoveryProps) {
  const [foodFilter, setFoodFilter] = useState<FoodFilter>('all')
  const [maxPrice, setMaxPrice] = useState<number | null>(maxPriceInr)

  const filteredMesses = useMemo(
    () =>
      messes.filter((mess) => {
        const foodMatches =
          foodFilter === 'all' ||
          (foodFilter === 'veg' && (mess.foodType === 'veg' || mess.foodType === 'both')) ||
          (foodFilter === 'non_veg' &&
            (mess.foodType === 'non_veg' || mess.foodType === 'both'))

        if (!foodMatches) return false

        if (maxPriceInr !== null && maxPrice !== null && maxPrice < maxPriceInr) {
          if (mess.startingPriceMinor === null) return false
          if (mess.startingPriceMinor / 100 > maxPrice) return false
        }

        return true
      }),
    [foodFilter, maxPrice, maxPriceInr, messes]
  )

  const clearFilters = () => {
    setFoodFilter('all')
    setMaxPrice(maxPriceInr)
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3 no-underline">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Utensils className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
                Hostel Mess Platform
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Student workspace
              </span>
            </span>
          </Link>
          <form action={signOutAction} className="hidden sm:block">
            <Button type="submit" variant="outline" size="sm" className="gap-2">
              Sign out
            </Button>
          </form>
          <form action={signOutAction} className="sm:hidden">
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-9 sm:px-6 sm:pt-12 lg:px-8">
        <section className="mb-8 flex flex-col gap-5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.19em] text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Student discovery
            </div>
            <h1 className="text-3xl font-bold leading-tight tracking-[-0.045em] text-slate-950 sm:text-4xl lg:text-5xl">
              Find your everyday table.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Compare approved mess services, check their starting prices, and choose food that fits your routine.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600 shadow-sm">
            <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
            {messes.length} {messes.length === 1 ? 'listing' : 'listings'} available
          </div>
        </section>

        <section
          aria-label="Mess filters"
          className="mb-7 grid gap-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:grid-cols-[1fr_300px]"
        >
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Leaf className="h-4 w-4 text-primary" aria-hidden="true" />
              Food preference
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by food preference">
              {foodFilters.map((filter) => (
                <Button
                  key={filter.value}
                  size="sm"
                  variant={foodFilter === filter.value ? 'default' : 'outline'}
                  aria-pressed={foodFilter === filter.value}
                  onClick={() => setFoodFilter(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <label htmlFor="max-price" className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                Price range
              </label>
              <span className="text-xs font-semibold tabular-nums text-slate-500">
                {maxPriceInr === null || maxPrice === null
                  ? 'Not available'
                  : 'Up to ₹' + maxPrice.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              id="max-price"
              type="range"
              min={0}
              max={maxPriceInr ?? 0}
              step={Math.max(1, Math.ceil((maxPriceInr ?? 0) / 50))}
              value={maxPrice ?? 0}
              disabled={maxPriceInr === null}
              onChange={(event) => setMaxPrice(Number(event.target.value))}
              className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
            />
            <div className="mt-2 flex justify-between text-[11px] text-slate-400">
              <span>₹0</span>
              <span>{maxPriceInr === null ? 'Active plan prices will appear here' : 'Highest listed price'}</span>
            </div>
          </div>
        </section>

        {loadError ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-700">
              <Search className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Listings could not be loaded</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
              The discovery service is temporarily unavailable. Please refresh the page to try again.
            </p>
          </Card>
        ) : (
          <>
            {planWarning ? (
              <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Some plan prices could not be loaded. Mess listings are still available below.
              </p>
            ) : null}

            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-800">
                {filteredMesses.length} {filteredMesses.length === 1 ? 'result' : 'results'}
              </h2>
              {foodFilter !== 'all' || (maxPriceInr !== null && maxPrice !== maxPriceInr) ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>

            {filteredMesses.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMesses.map((mess) => <MessCard key={mess.id} mess={mess} />)}
              </div>
            ) : messes.length > 0 ? (
              <Card className="flex flex-col items-center px-6 py-14 text-center">
                <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                  <Search className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">No messes match those filters</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                  Try a different food preference or increase your price range.
                </p>
                <Button className="mt-5" variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              </Card>
            ) : (
              <Card className="flex flex-col items-center px-6 py-14 text-center">
                <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-primary">
                  <Utensils className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">No approved messes yet</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                  New services will appear here after their listings are approved. Check back soon.
                </p>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  )
}
