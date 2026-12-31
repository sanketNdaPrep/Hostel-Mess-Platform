import { TriangleAlert } from 'lucide-react'
import { TrackerCard } from '@/components/my-tiffin/tracker-card'
import { TrackMessLink } from '@/components/my-tiffin/track-mess-link'
import { MAX_ACTIVE_TRACKERS } from '@/lib/tracker/away-rules'
import type { TrackerOverview } from '@/lib/tracker/fetch'

/**
 * The student's own trackers. On the dashboard it hides itself when there is nothing to show
 * (the Discover section already offers "Add my own mess"); on the profile it always shows.
 */
export function MyTiffinSection({
  trackers,
  loadError,
  hideWhenEmpty = false,
}: {
  trackers: TrackerOverview[]
  loadError: boolean
  hideWhenEmpty?: boolean
}) {
  if (hideWhenEmpty && !loadError && trackers.length === 0) return null

  return (
    <section id="my-tiffin" data-nav-section aria-labelledby="my-tiffin-heading" className={hideWhenEmpty ? 'mb-10 space-y-4' : 'space-y-4'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 id="my-tiffin-heading" className="font-display text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">My tiffin</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-ink-700">
            Meals you track yourself. It works out your end date and what is left. Tracked by you, not verified by the mess.
          </p>
        </div>
        {trackers.length < MAX_ACTIVE_TRACKERS ? (
          <TrackMessLink variant="outline" label="Add my custom mess" className="w-full shrink-0 sm:w-auto" />
        ) : null}
      </div>

      {loadError ? (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>We could not load your trackers right now. Your tracked meals are safe. Refresh the page to try again.</p>
        </div>
      ) : trackers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-warmborder bg-white px-5 py-8 text-center">
          <p className="text-sm font-bold text-ink-950">You are not tracking any mess yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-ink-700">
            Open any mess and tap “Track this mess”, or add your own mess with the button above.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {trackers.map((tracker) => (
            <TrackerCard key={tracker.id} tracker={tracker} />
          ))}
        </ul>
      )}
    </section>
  )
}
