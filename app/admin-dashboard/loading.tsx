import { Skeleton } from '@/components/ui/skeleton'

export default function AdminDashboardLoading() {
  return (
    <main
      className="min-h-[calc(100vh-4rem)] bg-[var(--canvas)] px-4 py-8 sm:px-6 sm:py-12"
      aria-label="Loading admin dashboard"
      aria-busy="true"
    >
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <Skeleton className="h-3 w-44" />
            <Skeleton className="h-9 w-56 sm:h-10" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-12 w-48 rounded-xl" />
        </header>

        <div className="mb-6 flex gap-2">
          <Skeleton className="h-11 w-36 rounded-lg" />
          <Skeleton className="h-11 w-28 rounded-lg" />
        </div>

        <div className="grid gap-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="grid gap-5 rounded-2xl border border-stone-200 bg-white p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
              <div className="space-y-4">
                <Skeleton className="h-5 w-48" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </div>
              <Skeleton className="h-11 w-full rounded-lg sm:w-44" />
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
