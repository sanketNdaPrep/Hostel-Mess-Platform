import { Skeleton } from '@/components/ui/skeleton'

export default function ApplyOwnerLoading() {
  return (
    <main
      className="min-h-[calc(100vh-4rem)] bg-[var(--canvas)] px-4 py-10 sm:px-6 sm:py-14"
      aria-label="Loading owner sign-up"
      aria-busy="true"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 space-y-3">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-9 w-64 sm:h-10" />
          <Skeleton className="h-4 w-full max-w-2xl" />
          <Skeleton className="h-4 w-4/5 max-w-xl" />
        </div>
        <div className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="space-y-3 border-b border-stone-100 bg-stone-50/80 px-6 py-6 sm:px-8">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-7 w-3/4" />
          </div>
          <div className="space-y-5 px-6 py-6 sm:px-8 sm:py-8">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ))}
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </main>
  )
}
