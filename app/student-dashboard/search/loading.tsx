import { Skeleton } from '@/components/ui/skeleton'

export default function SearchLoading() {
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 pb-16 pt-5 sm:px-6 sm:pt-8 lg:px-8" aria-label="Loading search results" aria-busy="true">
      <Skeleton className="h-11 w-48" />
      <Skeleton className="h-9 w-3/4 max-w-md" />
      <div className="flex gap-2">
        <Skeleton className="h-14 flex-1 rounded-xl" />
        <Skeleton className="h-14 w-24 rounded-xl" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-11 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="flex gap-4 rounded-2xl border border-warmborder bg-white p-4">
            <Skeleton className="h-24 w-24 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3.5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
