import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NearbySearchCard({
  locationMessage,
  locationState,
  discoveryMode,
  radiusKm,
  onRadiusChange,
  onFindNearby,
}: {
  locationMessage: string | null
  locationState: 'idle' | 'loading' | 'ready' | 'error'
  discoveryMode: 'fallback' | 'nearby'
  radiusKm: number
  onRadiusChange: (radiusKm: number) => void
  onFindNearby: () => void
}) {
  return (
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
        <select id="nearby-radius" value={radiusKm} onChange={(event) => onRadiusChange(Number(event.target.value))} className="h-11 rounded-lg border border-emerald-200 bg-white px-3 text-sm font-medium text-slate-700">
          <option value={5}>Within 5 km</option>
          <option value={10}>Within 10 km</option>
          <option value={20}>Within 20 km</option>
          <option value={50}>Within 50 km</option>
        </select>
        <Button type="button" className="min-h-11" onClick={onFindNearby} disabled={locationState === 'loading'}>
          <MapPin className="h-4 w-4" aria-hidden="true" />
          {locationState === 'loading' ? 'Finding…' : locationState === 'ready' ? 'Refresh nearby' : 'Use my location'}
        </Button>
      </div>
    </div>
  )
}
