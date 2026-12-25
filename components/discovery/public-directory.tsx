'use client'

import { useMemo, useState } from 'react'
import { ExternalLink, MapPin, Phone, Search, Utensils } from 'lucide-react'
import type { Tables } from '@/types/database'

type DirectoryListing = Pick<
  Tables<'directory_listings'>,
  | 'id'
  | 'source_number'
  | 'name'
  | 'zone'
  | 'area'
  | 'address'
  | 'phone'
  | 'listed_rating'
  | 'listed_review_count'
  | 'food_details'
  | 'timings'
  | 'menu_details'
  | 'pricing_details'
  | 'maps_url'
  | 'gallery_url'
>

type PublicDirectoryProps = {
  listings: DirectoryListing[]
  loadError?: boolean
}

const zoneOptions = [
  'All areas',
  'Central & Lalpur',
  'North Ranchi',
  'West Ranchi',
  'South Ranchi',
  'East & Outer Ranchi',
  'Ranchi-wide online',
]

export function PublicDirectory({ listings, loadError = false }: PublicDirectoryProps) {
  const [search, setSearch] = useState('')
  const [zone, setZone] = useState('All areas')

  const filteredListings = useMemo(() => {
    const query = search.trim().toLowerCase()
    return listings.filter((listing) => {
      const matchesZone = zone === 'All areas' || listing.zone === zone
      const searchable = [
        listing.name,
        listing.zone,
        listing.area,
        listing.address,
        listing.food_details,
        listing.menu_details,
      ].filter(Boolean).join(' ').toLowerCase()
      return matchesZone && (!query || searchable.includes(query))
    })
  }, [listings, search, zone])

  return (
    <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8" aria-labelledby="public-directory-title">
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Ranchi local directory</p>
          <h2 id="public-directory-title" className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            More mess &amp; tiffin services around Ranchi
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Public business listings with contact, menu, timings and map details. These providers are listed for discovery and are not enrolled in Meal Ledger subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-2">{listings.length} local listings</span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-2">{listings.filter((item) => item.phone).length} with phone numbers</span>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <span className="sr-only">Search local providers</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search provider, locality, food or menu…"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
          />
        </label>
        <label>
          <span className="sr-only">Filter by Ranchi area</span>
          <select
            value={zone}
            onChange={(event) => setZone(event.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10"
          >
            {zoneOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </label>
      </div>

      {loadError ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The local directory could not be loaded. Please refresh the page.
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center text-sm text-slate-600">
          No providers match that search. Try another name or area.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredListings.map((listing) => (
            <article key={listing.id} className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Ranchi listing · #{listing.source_number}</p>
                  <h3 className="mt-1.5 text-base font-bold leading-6 text-slate-950">{listing.name}</h3>
                </div>
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                  <Utensils className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <p className="mt-3 flex items-start gap-1.5 text-xs leading-5 text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{[listing.area, listing.address].filter(Boolean).join(' · ') || listing.zone}</span>
              </p>

              {listing.food_details ? <p className="mt-3 text-sm font-medium text-slate-700">{listing.food_details}</p> : null}
              {listing.menu_details ? (
                <p className="mt-2 line-clamp-3 text-sm leading-5 text-slate-600">{listing.menu_details}</p>
              ) : null}

              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-600">
                {listing.timings ? <p><span className="font-semibold text-slate-800">Timings:</span> {listing.timings}</p> : null}
                <p><span className="font-semibold text-slate-800">Pricing:</span> {listing.pricing_details || 'Not publicly listed'}</p>
                {listing.listed_rating !== null ? (
                  <p><span className="font-semibold text-slate-800">Maps rating:</span> {listing.listed_rating.toFixed(1)} / 5 ({listing.listed_review_count ?? 0} reviews in source listing)</p>
                ) : null}
              </div>

              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                {listing.phone ? (
                  <a href={'tel:' + listing.phone.replace(/[^+\d]/g, '')} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white no-underline transition hover:bg-emerald-900">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" /> Call
                  </a>
                ) : (
                  <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-slate-100 px-3 text-xs font-medium text-slate-500">Phone not listed</span>
                )}
                {listing.maps_url ? (
                  <a href={listing.maps_url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Map
                  </a>
                ) : null}
                {listing.gallery_url ? (
                  <a href={listing.gallery_url} target="_blank" rel="noreferrer" aria-label={'Open photos and listing for ' + listing.name} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50">
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Photos
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-5 text-xs leading-5 text-slate-500">
        Details and third-party ratings are reproduced from the supplied directory snapshot. Prices, hours, availability and contact details may change; please confirm with the provider. Photos open the provider’s public map listing where available; no third-party photos have been copied into this platform.
      </p>
    </section>
  )
}
