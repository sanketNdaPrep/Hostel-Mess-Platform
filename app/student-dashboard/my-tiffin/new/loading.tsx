import { Skeleton } from '@/components/ui/skeleton'

export default function NewTrackerLoading() {
  return (
    <main className="min-h-screen bg-background" aria-label="Loading the tracker form" aria-busy="true">
      <header className="border-b border-warmborder bg-canvas px-4 py-3 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          </div>
          <Skeleton className="h-11 w-11 rounded-full" />
        </div>
      </header>
      <div className="mx-auto max-w-2xl space-y-8 px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-56 rounded-lg" />
          <Skeleton className="h-4 w-full" />
        </div>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-11 w-full rounded-2xl" />
          </div>
        ))}
      </div>
    </main>
  )
}
