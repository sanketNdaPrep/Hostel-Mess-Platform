import { Clock, IndianRupee, Phone, ShieldQuestion, Star, Utensils } from 'lucide-react'
import { DIRECTORY_SNAPSHOT_LABEL, type ListedRating } from '@/lib/directory/listing-info'
import type { DirectoryInfo } from '@/lib/discovery/mess-detail'

/** Small chip for the page header: the rating as listed on Google, never mixed with platform reviews. */
export function GoogleRatingChip({ rating }: { rating: ListedRating }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-warmborder bg-white px-3 py-1 text-sm font-medium text-stone-700"
      title={'Rating listed on Google Maps, collected ' + DIRECTORY_SNAPSHOT_LABEL}
    >
      <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
      <span className="tabular-nums">{rating.score}</span>
      <span className="text-stone-500">
        on Google{rating.reviews ? ' · ' + rating.reviews : ''} · {DIRECTORY_SNAPSHOT_LABEL}
      </span>
    </span>
  )
}

/** Honest label for imported listings: where the data came from, and that it is not checked. */
export function DirectoryNotice() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
      <ShieldQuestion className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
      <div className="space-y-1 text-sm leading-6 text-stone-700">
        <p className="font-semibold text-stone-900">Listed from public sources, not verified</p>
        <p>
          These details were collected from public listings in {DIRECTORY_SNAPSHOT_LABEL}. The provider has not confirmed them, and this
          mess is not on Meal Ledger yet, so you cannot subscribe here. Please call to confirm hours, prices and availability.
        </p>
      </div>
    </div>
  )
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-primary">{icon}</span>
      <div className="min-w-0">
        <dt className="text-[11px] font-medium uppercase tracking-[0.13em] text-stone-400">{label}</dt>
        <dd className="mt-0.5 whitespace-pre-line break-words text-sm leading-6 text-stone-700">{value}</dd>
      </div>
    </div>
  )
}

/** Food, hours, menu and prices exactly as listed. Rows without real information are left out. */
export function DirectoryFacts({ directory }: { directory: DirectoryInfo }) {
  const rows: { key: string; icon: React.ReactNode; label: string; value: string }[] = []
  if (directory.foodDetails) rows.push({ key: 'food', icon: <Utensils className="h-4 w-4" aria-hidden="true" />, label: 'Food', value: directory.foodDetails })
  if (directory.timings) rows.push({ key: 'hours', icon: <Clock className="h-4 w-4" aria-hidden="true" />, label: 'Listed hours', value: directory.timings })
  if (directory.menuDetails) rows.push({ key: 'menu', icon: <Utensils className="h-4 w-4" aria-hidden="true" />, label: 'Menu', value: directory.menuDetails })
  if (directory.pricingDetails) rows.push({ key: 'price', icon: <IndianRupee className="h-4 w-4" aria-hidden="true" />, label: 'Prices', value: directory.pricingDetails })

  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">
        No details were published for this provider. Call to ask about food, hours and prices.
      </p>
    )
  }
  return (
    <dl className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
      {rows.map((row) => (
        <DetailRow key={row.key} icon={row.icon} label={row.label} value={row.value} />
      ))}
    </dl>
  )
}

/** Call buttons. This page is for signed-in students only, so phone numbers are shown here and nowhere public. */
export function DirectoryContact({ directory }: { directory: DirectoryInfo }) {
  if (directory.phones.length === 0) {
    return <p className="text-sm text-stone-500">No phone number is listed for this provider.</p>
  }
  return (
    <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {directory.phones.map((phone) => (
        <li key={phone.tel}>
          <a
            href={'tel:' + phone.tel}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground no-underline hover:opacity-90 sm:w-auto"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Call </span>
            <span className="tabular-nums">{phone.display}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
