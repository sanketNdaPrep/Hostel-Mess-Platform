import { Skeleton } from '@/components/ui/skeleton'

export default function OwnerDashboardLoading() {
  return (
    <main
      className="min-h-screen bg-background px-4 pb-16 pt-6 sm:px-6 lg:px-8"
      aria-label="Loading owner operations"
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-9 flex items-center justify-between border-b border-warmborder bg-white/80 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-2.5 w-28" />
            </div>
          </div>
          <Skeleton className="h-11 w-20 rounded-lg sm:h-9" />
        </header>

        <section className="mb-8 space-y-3">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-10 w-3/4 max-w-xl rounded-lg sm:h-12" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </section>

        <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-warmborder bg-white p-4 sm:p-5">
            <Skeleton className="mb-4 h-3 w-28" />
            <Skeleton className="mb-2 h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="rounded-2xl border border-warmborder bg-white p-4 sm:p-5">
            <Skeleton className="mb-4 h-3 w-24" />
            <Skeleton className="mb-2 h-8 w-12" />
            <Skeleton className="h-3 w-32" />
          </div>
          <div className="col-span-2 rounded-2xl border border-warmborder bg-white p-4 sm:col-span-1 sm:p-5">
            <Skeleton className="mb-4 h-3 w-24" />
            <Skeleton className="mb-2 h-8 w-12" />
            <Skeleton className="h-3 w-32" />
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-2" aria-label="Loading mess operations">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-warmborder bg-white">
              <div className="flex items-center justify-between border-b border-warmborder px-5 py-4 sm:px-6">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex items-end justify-between gap-4">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-6 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <Skeleton className="h-16 w-24 rounded-xl" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
                <div className="space-y-3 rounded-xl border border-warmborder p-3">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                  <Skeleton className="h-14 w-full rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  )
}
