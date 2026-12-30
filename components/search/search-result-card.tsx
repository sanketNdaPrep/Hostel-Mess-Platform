import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Navigation, Star } from 'lucide-react'
import { DietInline } from '@/components/discovery/diet-mark'
import { MessMonogram } from '@/components/discovery/mess-monogram'
import { TrackMessLink } from '@/components/my-tiffin/track-mess-link'
import { HighlightedText } from '@/components/search/highlighted-text'
import { DIRECTORY_SNAPSHOT_LABEL } from '@/lib/directory/listing-info'
import { formatInr } from '@/lib/discovery/format'
import { canOptimizeImage } from '@/lib/discovery/images'
import { formatDistance, type SearchResult } from '@/lib/discovery/search/results'
import { staggerClass } from '@/lib/motion'

/** One result row. The card body opens the mess page; the footer button starts tracking this mess. */
export function SearchResultCard({ result, query, index }: { result: SearchResult; query: string; index: number }) {
  const place = [result.areaLabel, result.zone].filter((part, position, all): part is string => Boolean(part) && all.indexOf(part) === position)

  return (
    <li className={'motion-preset-fade motion-duration-300 ' + staggerClass(index)}>
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-warmborder bg-white shadow-card transition-shadow duration-200 hover:shadow-card-hover">
      <Link
        href={'/student-dashboard/mess/' + result.id}
        className="group flex min-h-11 flex-1 gap-3.5 p-3 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-4 sm:p-4"
      >
        <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-900 sm:h-24 sm:w-24">
          {result.coverImageUrl ? (
            <Image
              src={result.coverImageUrl}
              alt=""
              fill
              unoptimized={!canOptimizeImage(result.coverImageUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)}
              sizes="96px"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center">
              <MessMonogram name={result.name} className="h-12 w-12 text-2xl" />
            </span>
          )}
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 font-display text-base font-extrabold leading-snug tracking-tight text-ink-950 sm:text-lg">
              <HighlightedText text={result.name} query={query} />
            </h3>
            {result.distanceKm !== null ? (
              <span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-ink-950">
                <Navigation className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {formatDistance(result.distanceKm, result.distanceApproximate)}
              </span>
            ) : null}
          </span>

          {place.length > 0 ? (
            <span className="flex min-w-0 items-center gap-1.5 text-sm text-ink-700">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span className="line-clamp-1">
                <HighlightedText text={place.join(' · ')} query={query} />
              </span>
            </span>
          ) : null}

          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {result.googleRating ? (
              <span
                className="inline-flex items-center gap-1 text-xs font-semibold text-ink-700"
                title={'Rating listed on Google Maps, collected ' + DIRECTORY_SNAPSHOT_LABEL}
              >
                <Star className="h-3.5 w-3.5 fill-turmeric-700 text-turmeric-700" aria-hidden="true" />
                <span className="tabular-nums">{result.googleRating.score}</span>
                <span className="font-normal text-ink-500">
                  on Google{result.googleRating.reviews ? ' · ' + result.googleRating.reviews : ''}
                </span>
              </span>
            ) : null}
            <DietInline foodType={result.foodType} inferred={result.dietInferred} />
          </span>

          {result.matchedDishes.length > 0 ? (
            <span className="line-clamp-1 text-xs text-ink-700">
              <span className="text-ink-500">Serves </span>
              {result.matchedDishes.map((dish, position) => (
                <span key={dish}>
                  {position > 0 ? ', ' : ''}
                  <HighlightedText text={dish} query={query} />
                </span>
              ))}
            </span>
          ) : null}

          <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 pt-0.5 text-xs text-ink-500">
            {result.startingPriceMinor !== null ? (
              <span className="font-semibold tabular-nums text-ink-950">From {formatInr(result.startingPriceMinor)}</span>
            ) : (
              <span className="text-ink-500">{result.adminManaged ? 'Listed from public sources' : 'Price not listed'}</span>
            )}
          </span>
        </span>
      </Link>
      <div className="border-t border-warmborder px-3 py-1 sm:px-4">
        <TrackMessLink
          messId={result.id}
          variant="secondary"
          label="Track this mess"
          className="h-11 w-full justify-center bg-transparent text-brand-700 hover:bg-brand-50 sm:h-11"
        />
      </div>
      </div>
    </li>
  )
}
