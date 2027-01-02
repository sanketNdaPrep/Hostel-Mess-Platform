import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, Bike, ExternalLink, Info, MapPin, Navigation, Star } from 'lucide-react'
import { ListingRequestCard } from '@/components/mess-detail/listing-request-card'
import { DirectoryContact, DirectoryFacts, DirectoryNotice, GoogleRatingChip } from '@/components/mess-detail/directory-details'
import { MenuSection } from '@/components/mess-detail/menu-section'
import { MessMap } from '@/components/mess-detail/mess-map'
import { TrackMessLink } from '@/components/my-tiffin/track-mess-link'
import { SubscribeButton } from '@/components/mess-detail/subscribe-button'
import { stripPlusCode } from '@/lib/directory/geocode'
import { DietPill } from '@/components/discovery/diet-mark'
import { MessMonogram } from '@/components/discovery/mess-monogram'
import { TrustBadge } from '@/components/discovery/trust-badge'
import { Card } from '@/components/ui/card'
import { formatClockTime, formatInr } from '@/lib/discovery/format'
import { canOptimizeImage } from '@/lib/discovery/images'
import { buildDirectionsUrl, buildMapsUrl } from '@/lib/discovery/maps'
import type { MessDetail } from '@/lib/discovery/mess-detail'
import { describeMealTypes, pricePerMealMinor } from '@/lib/discovery/plan-pricing'
import { getMessTrust } from '@/lib/discovery/trust'
import type { DiscoveryMess, FoodType } from '@/lib/discovery/types'
import { isoWeekdayOfIstDate, type IstDateTime } from '@/lib/ledger/ist'
import { MENU_MEAL_ORDER, pickMenuView, type MenuMealType } from '@/lib/menu/current-meal'
import { buildMenuCells } from '@/lib/menu/menu-cells'

const KIND_LABELS: Record<string, string> = { kitchen: 'Kitchen', dining: 'Dining area', other: 'Mess' }

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id + '-title'} className="space-y-4 motion-preset-fade motion-duration-300">
      <h2 id={id + '-title'} className="text-lg font-bold tracking-tight text-ink-900">
        {title}
      </h2>
      {children}
    </section>
  )
}

function toFoodType(value: string | null): FoodType {
  return value === 'veg' || value === 'non_veg' || value === 'both' ? value : null
}

/** One server-rendered page for a mess. `now` must be the server's IST clock. */
export function MessDetailView({ detail, warnings, now, hasPendingRemoval = false }: { detail: MessDetail; warnings: string[]; now: IstDateTime; hasPendingRemoval?: boolean }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const foodType = toFoodType(detail.foodType)
  const trust = getMessTrust({ reviewCount: detail.reviewCount, averageRating: detail.averageRating })
  const addressParts = [detail.addressLine ?? detail.location, detail.city, detail.state, detail.postalCode]
  const place = stripPlusCode(addressParts.filter((part): part is string => Boolean(part && part.trim())).join(', '))
  const mapsUrl = buildMapsUrl({ latitude: detail.latitude, longitude: detail.longitude, addressParts })
  const directionsUrl = buildDirectionsUrl({ latitude: detail.latitude, longitude: detail.longitude, addressParts })
  const directory = detail.directory
  const hasPin = detail.latitude !== null && detail.longitude !== null
  // The Google Maps photos link searches by address, never by a stored URL.
  const photosUrl = buildMapsUrl({ latitude: null, longitude: null, addressParts: [detail.name, ...addressParts] })
  const startingPrice = detail.plans.length > 0 ? Math.min(...detail.plans.map((plan) => plan.priceMinor)) : null
  const canSubscribe = detail.status === 'approved' && detail.plans.length > 0

  const cells = buildMenuCells(detail.menu, detail.dishLibrary)
  const start = pickMenuView(detail.mealSettings, now, detail.menu)
  const mealTimes = {} as Record<MenuMealType, string | null>
  for (const meal of MENU_MEAL_ORDER) {
    const setting = detail.mealSettings.find((item) => item.meal_type === meal && item.is_available)
    const from = formatClockTime(setting?.service_start_time ?? null)
    const to = formatClockTime(setting?.service_end_time ?? null)
    mealTimes[meal] = from && to ? from + ' to ' + to : from
  }

  const checkoutMess: DiscoveryMess = {
    id: detail.id,
    name: detail.name,
    description: detail.description,
    location: detail.addressLine ?? detail.location,
    city: detail.city,
    state: detail.state,
    foodType,
    coverImageUrl: detail.coverImageUrl,
    startingPriceMinor: startingPrice,
    plans: detail.plans,
    upiId: detail.payment.upiId,
    phoneNumber: detail.payment.phoneNumber,
    qrCodeUrl: detail.payment.qrCodeUrl,
    distanceKm: null,
    averageRating: detail.averageRating,
    reviewCount: detail.reviewCount,
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <Link href="/student-dashboard#discover" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-700 no-underline hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to all messes
      </Link>

      <Card className="overflow-hidden rounded-[28px] border-warmborder bg-white shadow-card">
        <div className={'relative overflow-hidden bg-ink-900 ' + (detail.coverImageUrl ? 'aspect-[16/9]' : 'h-44 sm:h-52')}>
          {detail.coverImageUrl ? (
            <Image
              src={detail.coverImageUrl}
              alt={detail.name + ' cover'}
              fill
              priority
              unoptimized={!canOptimizeImage(detail.coverImageUrl, supabaseUrl)}
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center">
              <MessMonogram name={detail.name} className="h-20 w-20 text-4xl" />
            </span>
          )}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink-950/50 to-transparent" />
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">{detail.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-warmborder">
                <DietPill foodType={foodType} className="shadow-none" />
              </span>
              <TrustBadge trust={trust} />
              <span className="flex items-center gap-1.5 text-sm font-medium text-ink-700">
                <Star className="h-4 w-4 fill-turmeric-700 text-turmeric-700" aria-hidden="true" />
                {detail.reviewCount > 0 && detail.averageRating !== null
                  ? detail.averageRating.toFixed(1) + ' (' + detail.reviewCount + (detail.reviewCount === 1 ? ' review)' : ' reviews)')
                  : 'No ratings yet'}
              </span>
              {directory?.googleRating ? <GoogleRatingChip rating={directory.googleRating} /> : null}
            </div>
          </div>
          {directory && detail.plans.length === 0 ? (
            <div className="flex flex-col gap-3 border-t border-stone-100 pt-4">
              <p className="rounded-lg bg-stone-50 px-3 py-2 text-center text-xs text-ink-500">
                Not on Meal Ledger yet. Contact the provider directly.
              </p>
              <TrackMessLink messId={detail.id} variant="default" className="w-full sm:w-auto sm:self-start" />
              <p className="text-xs leading-5 text-ink-500">
                Already eat here? Track your own meals. It is a private calculator, tracked by you and not verified by the mess.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-medium text-ink-500">Starting price</p>
                <p className="mt-1 font-display text-2xl font-extrabold tracking-tight tabular-nums text-ink-950">
                  {startingPrice === null ? 'Price not listed' : 'From ' + formatInr(startingPrice)}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {canSubscribe ? (
                  <>
                    <SubscribeButton mess={checkoutMess} className="w-full sm:w-auto" />
                    <TrackMessLink messId={detail.id} className="w-full sm:w-auto" label="Track it myself" />
                  </>
                ) : (
                  <>
                    <p className="rounded-lg bg-stone-50 px-3 py-2 text-center text-xs text-ink-500">
                      {detail.status === 'approved' ? 'No active plans available' : 'Not taking new subscriptions'}
                    </p>
                    <TrackMessLink messId={detail.id} className="w-full sm:w-auto" />
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>

      {warnings.length > 0 ? (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-turmeric-800">
          Some details ({warnings.join(', ')}) could not be loaded. Refresh the page to try again.
        </p>
      ) : null}

      {directory && detail.plans.length === 0 ? <DirectoryNotice /> : null}

      <Section id="about" title={directory ? 'Details from the listing' : 'About this mess'}>
        {directory ? (
          <DirectoryFacts directory={directory} />
        ) : (
          <p className="whitespace-pre-line text-sm leading-6 text-ink-700">
            {detail.description?.trim() || 'The owner has not added a description yet.'}
          </p>
        )}
      </Section>

      {directory ? (
        <Section id="contact" title="Contact">
          <DirectoryContact directory={directory} />
        </Section>
      ) : null}

      {directory && detail.adminManaged ? (
        <ListingRequestCard messId={detail.id} messName={detail.name} hasPendingRemoval={hasPendingRemoval} />
      ) : null}

      <Section id="location" title="Location">
        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <p className="flex items-start gap-2 text-sm text-ink-700">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 break-words">{place || 'Address not added yet'}</span>
          </p>
          {!directory && detail.deliveryRadiusKm > 0 ? (
            <p className="flex items-start gap-2 text-sm text-ink-700">
              <Bike className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Delivers within {detail.deliveryRadiusKm} km
            </p>
          ) : null}
          {hasPin ? (
            <MessMap
              latitude={detail.latitude as number}
              longitude={detail.longitude as number}
              precision={detail.locationPrecision}
              name={detail.name}
            />
          ) : directory ? (
            <p className="text-xs leading-5 text-ink-500">No map pin yet for this listing. Use the Google Maps buttons to find it.</p>
          ) : null}
          <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary no-underline hover:underline"
              >
                Open in Google Maps <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
            {directionsUrl ? (
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary no-underline hover:underline"
              >
                Get directions <Navigation className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        </div>
      </Section>

      {directory && detail.plans.length === 0 ? null : (
      <Section id="plans" title="Plans and price">
        {detail.plans.length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-ink-500">
            No active plans yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {detail.plans.map((plan) => {
              const perMeal = pricePerMealMinor(plan.priceMinor, plan.entitledMeals)
              return (
                <li key={plan.id} className="space-y-2 rounded-3xl border border-warmborder bg-white p-5 shadow-card">
                  <p className="font-semibold text-ink-900">{plan.name}</p>
                  <p className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-ink-950">{formatInr(plan.priceMinor)}</p>
                  <p className="text-sm text-ink-700">
                    {plan.entitledMeals} meals · {describeMealTypes(plan.mealTypes)}
                  </p>
                  {perMeal !== null ? <p className="text-sm font-medium text-leaf-800">About {formatInr(perMeal)} per meal</p> : null}
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-leaf-800" aria-hidden="true" />
          <div className="space-y-1 text-sm leading-6 text-ink-700">
            <p className="font-semibold text-ink-900">How meals are counted</p>
            <p className="whitespace-pre-line">
              {detail.pricingNote?.trim() ||
                'Each plan includes a fixed number of meals. A meal you pause before the cutoff is added back, so your end date moves later instead of the meal being lost.'}
            </p>
          </div>
        </div>
      </Section>
      )}

      {directory && detail.menu.length === 0 ? null : (
        <Section id="menu" title="Menu">
          <MenuSection
            cells={cells}
            start={start ? { weekday: start.weekday, mealType: start.mealType, moment: start.moment } : null}
            todayWeekday={isoWeekdayOfIstDate(now.date)}
            mealTimes={mealTimes}
          />
        </Section>
      )}

      <Section id="photos" title="Kitchen and dining photos">
        {detail.gallery.length === 0 ? (
          <div className="space-y-2 rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-ink-500">
            <p>{directory ? 'No photos here yet.' : 'The owner has not added photos yet.'}</p>
            {directory && photosUrl ? (
              <a
                href={photosUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary no-underline hover:underline"
              >
                See photos on Google Maps <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {detail.gallery.map((photo) => (
              <li key={photo.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                <div className="relative aspect-[4/3] bg-stone-100">
                  <Image
                    src={photo.url}
                    alt={photo.caption || (KIND_LABELS[photo.kind] ?? 'Mess') + ' photo of ' + detail.name}
                    fill
                    unoptimized={!canOptimizeImage(photo.url, supabaseUrl)}
                    sizes="(max-width: 640px) 50vw, 240px"
                    className="object-cover"
                  />
                </div>
                <p className="px-3 py-2 text-xs text-ink-700">
                  <span className="font-semibold text-ink-900">{KIND_LABELS[photo.kind] ?? 'Mess'}</span>
                  {photo.caption ? ' · ' + photo.caption : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </main>
  )
}
