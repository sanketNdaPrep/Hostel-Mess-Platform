'use client'

import { useMemo, useState, useTransition } from 'react'
import { loadMoreApprovedMessesForDashboard, loadNearbyMessesForDashboard } from '@/app/student-dashboard/nearby-actions'
import type { DiscoveryMess, FoodFilter } from '@/lib/discovery/types'

/** All discovery state: nearby search, fallback listing with paging, and the client-side filters. */
export function useMessDiscovery({
  messes,
  maxPriceInr,
  initialHasMore,
}: {
  messes: DiscoveryMess[]
  maxPriceInr: number | null
  initialHasMore: boolean
}) {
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

  const filtersActive = foodFilter !== 'all' || (availableMaxPriceInr !== null && maxPrice !== availableMaxPriceInr)

  return {
    foodFilter,
    setFoodFilter,
    discoveryMesses,
    discoveryMode,
    radiusKm,
    setRadiusKm,
    locationState,
    locationMessage,
    nearbyPlanWarning,
    loadMoreError,
    isLoadingMore,
    availableMaxPriceInr,
    maxPrice,
    setMaxPrice,
    filteredMesses,
    hasMoreResults,
    filtersActive,
    handleFindNearby,
    handleLoadMore,
    clearFilters,
  }
}
