'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPinOff } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

type MessMapProps = {
  latitude: number
  longitude: number
  /** `exact` draws a pin, `approximate` draws a shaded area. Null (owner pin) is drawn as a pin. */
  precision: 'exact' | 'approximate' | null
  name: string
}

type MapStatus = 'loading' | 'ready' | 'error'

const APPROXIMATE_RADIUS_METERS = 600

const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true">' +
  '<path d="M16 1C8.3 1 2 7.2 2 14.9 2 25 16 39 16 39s14-14 14-24.1C30 7.2 23.7 1 16 1z" fill="#047857" stroke="#ffffff" stroke-width="2"/>' +
  '<circle cx="16" cy="15" r="5.5" fill="#ffffff"/></svg>'

/**
 * Small OpenStreetMap map (Leaflet). Loaded only when it scrolls near the screen. One-finger drag is
 * left to page scrolling on phones, and the mouse wheel never zooms, so the map cannot trap scrolling.
 * Buttons for Google Maps sit next to it in the page, so the map is a bonus and never the only way in.
 */
export function MessMap({ latitude, longitude, precision, name }: MessMapProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mapElementRef = useRef<HTMLDivElement>(null)
  // Old browsers without IntersectionObserver load the map right away.
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  const [status, setStatus] = useState<MapStatus>('loading')
  const [tilesFailed, setTilesFailed] = useState(false)

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin: '300px' }
    )
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!near) return
    const element = mapElementRef.current
    if (!element) return
    let cancelled = false
    let removeMap: (() => void) | null = null

    import('leaflet')
      .then((L) => {
        if (cancelled) return
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const map = L.map(element, {
          center: [latitude, longitude],
          zoom: precision === 'approximate' ? 14 : 16,
          scrollWheelZoom: false,
          dragging: !L.Browser.mobile,
          zoomAnimation: !reduceMotion,
          fadeAnimation: !reduceMotion,
          markerZoomAnimation: !reduceMotion,
        })
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
        tiles.on('tileerror', () => setTilesFailed(true))
        tiles.addTo(map)

        if (precision === 'approximate') {
          L.circle([latitude, longitude], {
            radius: APPROXIMATE_RADIUS_METERS,
            color: '#047857',
            weight: 2,
            fillColor: '#10b981',
            fillOpacity: 0.2,
          }).addTo(map)
        } else {
          L.marker([latitude, longitude], {
            icon: L.divIcon({ className: '', html: PIN_SVG, iconSize: [32, 40], iconAnchor: [16, 40] }),
            keyboard: false,
            interactive: false,
          }).addTo(map)
        }

        removeMap = () => map.remove()
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
      removeMap?.()
    }
  }, [near, latitude, longitude, precision])

  return (
    <div ref={wrapperRef} className="space-y-2">
      <div className="relative isolate z-0 h-64 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 sm:h-72">
        <div ref={mapElementRef} role="region" aria-label={'Map showing the location of ' + name} className="h-full w-full" />
        {status === 'loading' ? (
          <div role="status" className="absolute inset-0 flex animate-pulse items-center justify-center bg-stone-100 text-sm text-stone-500">
            Loading map…
          </div>
        ) : null}
        {status === 'error' ? (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-stone-50 px-6 text-center text-sm text-stone-600">
            <MapPinOff className="h-6 w-6 text-stone-400" aria-hidden="true" />
            The map could not load. Use the Google Maps buttons below.
          </div>
        ) : null}
      </div>
      {tilesFailed && status === 'ready' ? (
        <p role="status" className="text-xs text-amber-800">
          Some map tiles did not load. Check your connection or use the Google Maps buttons below.
        </p>
      ) : null}
      <p className="text-xs leading-5 text-stone-500">
        {precision === 'approximate'
          ? 'Approximate area, placed from the written address. The exact entrance may differ, so check the address too.'
          : 'Pin placed from the listed address.'}
      </p>
    </div>
  )
}
