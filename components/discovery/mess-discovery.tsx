'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import {
  ArrowUpRight,
  CheckCircle2,
  Leaf,
  MapPin,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Utensils,
} from 'lucide-react'
import { StudentSignOutForm } from '@/components/auth/sign-out-form'
import { createPendingSubscriptionForDashboard } from '@/app/student-dashboard/actions'
import { loadMoreApprovedMessesForDashboard, loadNearbyMessesForDashboard } from '@/app/student-dashboard/nearby-actions'
import { StudentMealLedger, type PendingSubscriptionNotice, type WeeklyMealDay } from '@/components/student-dashboard/student-meal-ledger'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { getMessTrust } from '@/lib/discovery/trust'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type FoodType = 'veg' | 'non_veg' | 'both' | null
type FoodFilter = 'all' | 'veg' | 'non_veg'

export type DiscoveryPlan = {
  id: string
  name: string
  entitledMeals: number
  mealTypes: string[]
  billingMode: string
  priceMinor: number
  currencyCode: string
}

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
  plans: DiscoveryPlan[]
  upiId: string | null
  phoneNumber: string | null
  qrCodeUrl: string | null
  distanceKm: number | null
  averageRating: number | null
  reviewCount: number
}

export type StudentSubscriptionOverview = {
  planName: string
  messName: string
  messLocation: string | null
  startDate: string
  entitledMeals: number | null
  mealTypes: string[]
  priceMinor: number | null
  currencyCode: string | null
  summary: {
    consumedMeals: number
    pausedMeals: number
    remainingMeals: number | null
    endDate: string | null
    projectionAvailable: boolean
  }
}

type MessDiscoveryProps = {
  messes: DiscoveryMess[]
  studentName?: string | null
  subscription?: StudentSubscriptionOverview | null
  pendingSubscription?: PendingSubscriptionNotice | null
  subscriptionLoadError?: boolean
  weekDays?: WeeklyMealDay[]
  ledgerLoadError?: boolean
  maxPriceInr: number | null
  initialHasMore?: boolean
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

function formatDate(isoDate: string) {
  const parts = isoDate.split('-').map(Number)
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)))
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
  const trust = getMessTrust({ reviewCount: mess.reviewCount, averageRating: mess.averageRating })
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion() !== false
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState(mess.plans[0]?.id ?? '')
  const [actionResult, setActionResult] = useState<
    | { success: true; subscriptionId: string }
    | { success: false; message: string }
    | null
  >(null)
  const [isPending, startTransition] = useTransition()
  const place = [mess.location, mess.city, mess.state]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ')
  const selectedPlan = mess.plans.find((plan) => plan.id === selectedPlanId) ?? mess.plans[0]
  const paymentReady = Boolean(mess.upiId?.trim() || mess.qrCodeUrl)

  function openCheckout() {
    setSelectedPlanId(mess.plans[0]?.id ?? '')
    setActionResult(null)
    setCheckoutOpen(true)
  }

  function submitPaymentConfirmation() {
    if (!selectedPlan || !paymentReady) return
    startTransition(async () => {
      const result = await createPendingSubscriptionForDashboard(selectedPlan.id)
      setActionResult(result)
      if (result.success) router.refresh()
    })
  }

  return (
    <motion.article
      className="h-full"
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.995 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
    >
      <Card className="group h-full overflow-hidden border-slate-200/80 bg-white transition-shadow duration-200 hover:shadow-xl hover:shadow-slate-900/5 motion-preset-fade motion-duration-200">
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
          {mess.distanceKm !== null ? (
            <div className="absolute right-4 top-4">
              <Badge variant="outline" className="border-white/70 bg-white/90 text-slate-700 shadow-sm">
                {mess.distanceKm.toFixed(1)} km away
              </Badge>
            </div>
          ) : null}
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
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-xs font-medium text-slate-500">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{mess.reviewCount > 0 && mess.averageRating !== null ? mess.averageRating.toFixed(1) + ' ★ (' + mess.reviewCount + ')' : 'No ratings yet'}</span>
              {trust === 'verified' ? <Badge variant="success"><ShieldCheck className="h-3 w-3" aria-hidden="true" />Verified</Badge> : null}
              {trust === 'new' ? <Badge variant="outline">New</Badge> : null}
            </div>
          </div>

          {mess.plans.length > 0 ? (
            <Button className="w-full" onClick={openCheckout}>
              Subscribe <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
              No active plans available
            </p>
          )}
        </div>
      </Card>

      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="pr-8">
            <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <DialogTitle>Complete your subscription</DialogTitle>
            <DialogDescription>
              Review your plan, then scan to pay via UPI. Your subscription stays pending until the mess confirms your payment.
            </DialogDescription>
          </DialogHeader>

          {mess.plans.length > 1 ? (
            <div className="space-y-2">
              <label htmlFor={'plan-' + mess.id} className="text-sm font-semibold text-slate-700">
                Choose a plan
              </label>
              <select
                id={'plan-' + mess.id}
                value={selectedPlan?.id ?? ''}
                onChange={(event) => {
                  setSelectedPlanId(event.target.value)
                  setActionResult(null)
                }}
                className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {mess.plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} · {plan.currencyCode} {(plan.priceMinor / 100).toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {selectedPlan ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{selectedPlan.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedPlan.entitledMeals} meals · {selectedPlan.mealTypes.join(', ')}
                </p>
              </div>
              <p className="shrink-0 text-base font-bold text-slate-950 tabular-nums">
                {selectedPlan.currencyCode === 'INR'
                  ? formatInr(selectedPlan.priceMinor)
                  : selectedPlan.currencyCode + ' ' + (selectedPlan.priceMinor / 100).toFixed(2)}
              </p>
            </div>
          ) : null}

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="mb-3 text-center text-sm font-semibold text-slate-800">Scan to pay via UPI</p>
            {mess.qrCodeUrl ? (
              <div className="mx-auto flex w-full max-w-[260px] justify-center rounded-xl border border-slate-100 bg-white p-2">
                <Image
                  src={mess.qrCodeUrl}
                  alt={mess.name + ' UPI payment QR code'}
                  width={244}
                  height={244}
                  unoptimized
                  className="h-auto max-h-60 w-full object-contain"
                />
              </div>
            ) : (
              <div className="mx-auto flex min-h-32 max-w-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
                <QrCode className="mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="text-xs text-slate-500">QR code not uploaded by this mess yet.</p>
              </div>
            )}
            {mess.upiId ? (
              <div className="mt-3 text-center">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">UPI ID</p>
                <p className="mt-1 select-all text-sm font-semibold text-slate-900">{mess.upiId}</p>
              </div>
            ) : null}
            {!paymentReady ? (
              <p role="alert" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs leading-5 text-amber-800">
                This mess has not added UPI payment details yet. Please contact the owner before proceeding.
              </p>
            ) : null}
          </div>

          {actionResult?.success ? (
            <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Payment request saved. Your subscription is pending owner confirmation; meal access has not started yet.</span>
            </div>
          ) : actionResult ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-800">
              {actionResult.message}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            {mess.phoneNumber ? (
              <a
                href={'tel:' + mess.phoneNumber.replace(/[^+\d]/g, '')}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50"
              >
                <Phone className="h-4 w-4" aria-hidden="true" /> Call Owner
              </a>
            ) : null}
            <Button
              className="min-h-11 flex-1"
              onClick={submitPaymentConfirmation}
              disabled={!paymentReady || !selectedPlan || isPending || actionResult?.success === true}
            >
              {isPending ? 'Saving request…' : actionResult?.success ? 'Request submitted' : 'I have paid'}
            </Button>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Payment is confirmed by the mess owner, not automatically.
          </div>
        </DialogContent>
      </Dialog>
    </motion.article>
  )
}

export function MessDiscovery({
  messes,
  maxPriceInr,
  initialHasMore = false,
  studentName = null,
  subscription = null,
  pendingSubscription = null,
  subscriptionLoadError = false,
  weekDays = [],
  ledgerLoadError = false,
  loadError = false,
  planWarning = false,
}: MessDiscoveryProps) {
  const shouldReduceMotion = useReducedMotion() !== false
  const [foodFilter, setFoodFilter] = useState<FoodFilter>('all')
  const [fallbackMesses, setFallbackMesses] = useState<DiscoveryMess[]>(messes)
  const [discoveryMesses, setDiscoveryMesses] = useState<DiscoveryMess[]>(messes)
  const [discoveryMode, setDiscoveryMode] = useState<'fallback' | 'nearby'>('fallback')
  const [visibleNearbyCount, setVisibleNearbyCount] = useState(5)
  const [fallbackOffset, setFallbackOffset] = useState(messes.length)
  const [hasMoreFallback, setHasMoreFallback] = useState(initialHasMore)
  const [fallbackMaxPriceInr, setFallbackMaxPriceInr] = useState<number | null>(maxPriceInr)
  const [availableMaxPriceInr, setAvailableMaxPriceInr] = useState<number | null>(maxPriceInr)
  const [maxPrice, setMaxPrice] = useState<number | null>(maxPriceInr)
  const [radiusKm, setRadiusKm] = useState(10)
  const [locationCoords, setLocationCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locationState, setLocationState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [locationMessage, setLocationMessage] = useState<string | null>(null)
  const [nearbyPlanWarning, setNearbyPlanWarning] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [isLoadingMore, startLoadingMore] = useTransition()

  async function loadAtCoordinates(lat: number, lng: number) {
    setLocationState('loading')
    setLocationMessage(null)
    try {
      const result = await loadNearbyMessesForDashboard({ lat, lng, radiusKm })
      if (!result.success) {
        setLocationState('error')
        setLocationMessage(result.message + (discoveryMode === 'fallback'
          ? ' Showing recently added approved listings instead.'
          : ' Your previous nearby results are still shown.'))
        return
      }

      setLocationState('ready')
      setVisibleNearbyCount(5)
      setLoadMoreError(null)

      if (result.messes.length === 0) {
        setDiscoveryMode('fallback')
        setDiscoveryMesses(fallbackMesses)
        setAvailableMaxPriceInr(fallbackMaxPriceInr)
        setMaxPrice(fallbackMaxPriceInr)
        setNearbyPlanWarning(false)
        setLocationMessage('No approved messes with saved coordinates were found within your selected radius. Showing recently added approved listings instead.')
        return
      }

      setDiscoveryMode('nearby')
      setDiscoveryMesses(result.messes)
      setAvailableMaxPriceInr(result.maxPriceInr)
      setMaxPrice(result.maxPriceInr)
      setNearbyPlanWarning(result.planWarning)
      setLocationMessage('Showing messes that serve your location within ' + radiusKm + ' km.')
    } catch {
      setLocationState('error')
      setLocationMessage('Nearby messes could not be loaded. Showing your current approved listings instead.')
    }
  }

  function handleFindNearby() {
    if (locationCoords) {
      void loadAtCoordinates(locationCoords.lat, locationCoords.lng)
      return
    }
    if (!navigator.geolocation) {
      setLocationState('error')
      setLocationMessage('This browser does not support location access. Showing recently added approved listings instead.')
      return
    }
    setLocationState('loading')
    setLocationMessage('Waiting for your browser location permission…')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude }
        setLocationCoords(coords)
        void loadAtCoordinates(coords.lat, coords.lng)
      },
      (error) => {
        setLocationState('error')
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Showing recently added approved listings instead. You can allow location access to find nearby messes.'
          : error.code === error.TIMEOUT
            ? 'Your location request timed out. Showing recently added approved listings instead.'
            : 'Your location could not be determined. Showing recently added approved listings instead. Check your device location settings and try again.')
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    )
  }

  const filteredMesses = useMemo(() => {
    const visibleMesses = discoveryMode === 'nearby'
      ? discoveryMesses.slice(0, visibleNearbyCount)
      : discoveryMesses

    return visibleMesses.filter((mess) => {
      const foodMatches =
        foodFilter === 'all' ||
        (foodFilter === 'veg' && (mess.foodType === 'veg' || mess.foodType === 'both')) ||
        (foodFilter === 'non_veg' &&
          (mess.foodType === 'non_veg' || mess.foodType === 'both'))

      if (!foodMatches) return false

      if (availableMaxPriceInr !== null && maxPrice !== null && maxPrice < availableMaxPriceInr) {
        if (mess.startingPriceMinor === null) return false
        if (mess.startingPriceMinor / 100 > maxPrice) return false
      }

      return true
    })
  }, [availableMaxPriceInr, discoveryMesses, discoveryMode, foodFilter, maxPrice, visibleNearbyCount])

  function handleLoadMore() {
    setLoadMoreError(null)

    if (discoveryMode === 'nearby') {
      setVisibleNearbyCount((current) => Math.min(current + 5, discoveryMesses.length))
      return
    }

    startLoadingMore(() => {
      void (async () => {
        const result = await loadMoreApprovedMessesForDashboard(fallbackOffset)
        if (!result.success) {
          setLoadMoreError(result.message)
          return
        }

        const appendUnique = (current: DiscoveryMess[]) => {
          const knownIds = new Set(current.map((mess) => mess.id))
          return [...current, ...result.messes.filter((mess) => !knownIds.has(mess.id))]
        }

        setFallbackMesses(appendUnique)
        setDiscoveryMesses(appendUnique)
        setFallbackOffset((current) => current + result.messes.length)
        setHasMoreFallback(result.hasMore)

        const nextMaxPrice = Math.max(fallbackMaxPriceInr ?? 0, result.maxPriceInr ?? 0) || null
        setFallbackMaxPriceInr(nextMaxPrice)
        setAvailableMaxPriceInr(nextMaxPrice)
        setMaxPrice((current) => current === fallbackMaxPriceInr ? nextMaxPrice : current)
        if (result.planWarning) setNearbyPlanWarning(true)
      })().catch(() => {
        setLoadMoreError('More approved messes could not be loaded. Please try again.')
      })
    })
  }

  const hasMoreResults = discoveryMode === 'nearby'
    ? visibleNearbyCount < discoveryMesses.length
    : hasMoreFallback

  const clearFilters = () => {
    setFoodFilter('all')
    setMaxPrice(availableMaxPriceInr)
  }

  const consumed = subscription?.summary.consumedMeals ?? 0
  const entitled = subscription?.entitledMeals ?? 0
  const progress = entitled > 0 ? Math.min(100, (consumed / entitled) * 100) : 0
  const greeting = studentName?.trim().split(/\s+/)[0]

  return (
    <MotionConfig reducedMotion="user">
    <motion.main
      className="min-h-screen bg-background text-foreground"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
    >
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
          <StudentSignOutForm className="hidden sm:block">
            <Button type="submit" variant="outline" size="sm" className="gap-2">
              Sign out
            </Button>
          </StudentSignOutForm>
          <StudentSignOutForm className="sm:hidden">
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </StudentSignOutForm>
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
              {greeting ? 'Welcome back, ' + greeting + '.' : 'Your meals, in one place.'}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Manage your subscription, review this week’s meals, and discover approved mess services.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600 shadow-sm">
            <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
            {discoveryMesses.length} {discoveryMesses.length === 1 ? (discoveryMode === 'nearby' ? 'nearby listing' : 'approved listing') : (discoveryMode === 'nearby' ? 'nearby listings' : 'approved listings')}
          </div>
        </section>

        <section aria-label="Subscription overview" className="mb-9 grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
          {subscription ? (
            <>
              <Card className="overflow-hidden border-slate-200/80 bg-white motion-preset-fade motion-duration-200">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Current subscription</p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">{subscription.planName}</h2>
                    <p className="mt-1 text-sm font-medium text-slate-600">{subscription.messName}</p>
                    {subscription.messLocation ? <p className="mt-1 text-xs text-slate-400">{subscription.messLocation}</p> : null}
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-3 sm:px-6">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Started</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{formatDate(subscription.startDate)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Meal entitlement</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{subscription.entitledMeals === null ? 'Not set' : subscription.entitledMeals + ' meals'}</p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Plan price</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {subscription.priceMinor === null
                        ? 'Not available'
                        : subscription.currencyCode === 'INR' || !subscription.currencyCode
                          ? formatInr(subscription.priceMinor)
                          : subscription.currencyCode + ' ' + (subscription.priceMinor / 100).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:px-6">
                  <p className="text-xs text-slate-500">Included meals: {subscription.mealTypes.length > 0 ? subscription.mealTypes.join(', ') : 'Not specified'}</p>
                </div>
              </Card>
              <Card className="flex flex-col justify-between border-slate-200/80 bg-white p-5 sm:p-6 motion-preset-fade motion-duration-200">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Ledger progress</p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{subscription.summary.remainingMeals === null ? '—' : subscription.summary.remainingMeals}</p>
                      <p className="text-xs text-slate-500">Meals remaining</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold tracking-tight text-slate-950 tabular-nums">{subscription.summary.consumedMeals}</p>
                      <p className="text-xs text-slate-500">Marked served</p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" aria-label="Subscription consumption progress">
                    <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: progress + '%' }} />
                  </div>
                  <p className="mt-2 text-xs text-slate-400">{subscription.summary.pausedMeals} meals currently paused</p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Projected end date</p>
                  <p className="mt-1 text-lg font-bold text-slate-950">{subscription.summary.endDate ? formatDate(subscription.summary.endDate) : 'Not available yet'}</p>
                  {!subscription.summary.projectionAvailable ? (
                    <p className="mt-1 text-xs leading-5 text-slate-500">The projection will appear when subscription settings and ledger history are complete.</p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">Calculated dynamically from your meal ledger.</p>
                  )}
                </div>
              </Card>
            </>
          ) : (
            <Card className="flex flex-col justify-between gap-5 border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2 motion-preset-fade motion-duration-200">
              <div className="max-w-xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">Your subscription</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">{subscriptionLoadError ? 'Subscription details unavailable' : 'No active subscription yet'}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {subscriptionLoadError
                    ? 'We could not retrieve your subscription. Please refresh the page to try again.'
                    : pendingSubscription
                      ? 'Your payment request for ' + pendingSubscription.messName + ' is waiting for the mess owner to verify it. Meal access will start after confirmation.'
                      : 'Explore approved mess services below. Your meal balance and projected end date will appear here after an active subscription is created.'}
                </p>
              </div>
              <Link href="#discover" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-primary/90">
                Explore messes <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Card>
          )}
        </section>

        {pendingSubscription && !subscription ? (
          <Card className="mb-9 border-amber-200 bg-amber-50/70 p-5 sm:p-6 motion-preset-fade motion-duration-200">
            <Badge variant="muted">Payment pending</Badge>
            <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-950">Payment Pending</h2>
            <p className="mt-1 text-sm leading-6 text-slate-700">
              Waiting for the Mess Owner to verify your UPI transfer.
            </p>
            <div className="mt-4 rounded-xl border border-amber-200/80 bg-white/80 px-4 py-3">
              <p className="text-sm font-semibold text-slate-900">{pendingSubscription.messName}</p>
              <p className="mt-1 text-xs text-slate-600">{pendingSubscription.planName}</p>
              <p className="mt-1 text-xs text-slate-500">Your meal ledger will become available as soon as the owner confirms your payment.</p>
            </div>
          </Card>
        ) : (
          <StudentMealLedger
            days={weekDays}
            hasSubscription={Boolean(subscription)}
            hasConfiguredMeals={Boolean(subscription && subscription.mealTypes.some((meal) => ['breakfast', 'lunch', 'dinner'].includes(meal)))}
            pendingSubscription={pendingSubscription}
            loadError={ledgerLoadError}
          />
        )}

        <section id="discover" aria-labelledby="discovery-heading">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.19em] text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Discover services
              </div>
              <h2 id="discovery-heading" className="text-2xl font-bold leading-tight tracking-[-0.04em] text-slate-950 sm:text-3xl">Find your everyday table.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Compare approved mess services, starting prices, and food preferences.</p>
            </div>
            <span className="text-xs font-medium text-slate-400">Verified listings only</span>
          </div>

          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">Find messes near your hostel</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">Your precise location is used to find approved messes that serve your area. It is not saved to your profile.</p>
                {locationMessage ? <p role={locationState === 'error' ? 'alert' : 'status'} className={locationState === 'error' ? 'mt-2 text-xs font-medium text-rose-700' : 'mt-2 text-xs font-medium text-emerald-800'}>{locationMessage}</p> : discoveryMode === 'fallback' ? <p role="status" className="mt-2 text-xs font-medium text-emerald-800">Showing recently added approved messes. Use your location to find services nearby.</p> : null}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="nearby-radius" className="sr-only">Search radius</label>
              <select id="nearby-radius" value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} className="h-11 rounded-lg border border-emerald-200 bg-white px-3 text-sm font-medium text-slate-700">
                <option value={5}>Within 5 km</option>
                <option value={10}>Within 10 km</option>
                <option value={20}>Within 20 km</option>
                <option value={50}>Within 50 km</option>
              </select>
              <Button type="button" className="min-h-11" onClick={handleFindNearby} disabled={locationState === 'loading'}>
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {locationState === 'loading' ? 'Finding…' : locationState === 'ready' ? 'Refresh nearby' : 'Use my location'}
              </Button>
            </div>
          </div>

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
                {availableMaxPriceInr === null || maxPrice === null
                  ? 'Not available'
                  : 'Up to ₹' + maxPrice.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              id="max-price"
              type="range"
              min={0}
              max={availableMaxPriceInr ?? 0}
              step={Math.max(1, Math.ceil((availableMaxPriceInr ?? 0) / 50))}
              value={maxPrice ?? 0}
              disabled={availableMaxPriceInr === null}
              onChange={(event) => setMaxPrice(Number(event.target.value))}
              className="h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
            />
            <div className="mt-2 flex justify-between text-[11px] text-slate-400">
              <span>₹0</span>
              <span>{availableMaxPriceInr === null ? 'Plan prices are not available yet.' : 'Highest available plan price'}</span>
            </div>
          </div>
        </section>

        {loadError ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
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
            {(nearbyPlanWarning || planWarning) ? (
              <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Some plan prices could not be loaded. Mess listings are still available below.
              </p>
            ) : null}

            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-800">
                {filteredMesses.length} {filteredMesses.length === 1 ? 'result' : 'results'}
              </h2>
              {foodFilter !== 'all' || (availableMaxPriceInr !== null && maxPrice !== availableMaxPriceInr) ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>

            {filteredMesses.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence initial={false} mode="popLayout">
                  {filteredMesses.map((mess) => (
                    <motion.div
                      key={mess.id}
                      className="h-full"
                      layout={shouldReduceMotion ? false : 'position'}
                      exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -6 }}
                      transition={{
                        layout: { duration: 0.18, ease: [0.23, 1, 0.32, 1] },
                        opacity: { duration: 0.14 },
                        y: { duration: 0.14 },
                      }}
                    >
                      <MessCard mess={mess} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : discoveryMesses.length > 0 ? (
              <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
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
              <Card className="flex flex-col items-center px-6 py-14 text-center motion-preset-fade motion-duration-200">
                <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-primary">
                  <MapPin className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">{discoveryMode === 'fallback' ? 'No approved messes available yet' : 'No messes found nearby'}</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                  {discoveryMode === 'fallback'
                    ? 'New approved listings will appear here as mess owners join the platform.'
                    : 'Try increasing your search radius. A mess will appear only when it has saved coordinates and serves your location.'}
                </p>
                {discoveryMode === 'nearby' && locationState !== 'ready' ? <Button className="mt-5" onClick={handleFindNearby}>Use my location</Button> : null}
              </Card>
            )}
            {hasMoreResults ? (
              <div className="mt-7 flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-40"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? 'Loading more…' : 'Show more messes'}
                </Button>
              </div>
            ) : null}
            {loadMoreError ? (
              <p role="alert" className="mt-4 text-center text-sm font-medium text-rose-700">
                {loadMoreError}
              </p>
            ) : null}
          </>
          )}
        </section>
      </div>
    </motion.main>
    </MotionConfig>
  )
}
