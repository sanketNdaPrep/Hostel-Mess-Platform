import { Skeleton } from '@/components/ui/skeleton'

export default function StudentDashboardLoading() {
  return (
    <main
      className="min-h-screen bg-background px-4 pb-16 pt-6 sm:px-6 lg:px-8"
      aria-label="Loading student dashboard"
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-9 flex items-center justify-between border-b border-warmborder bg-canvas px-4 py-3 sm:px-6">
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
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-10 w-3/4 max-w-xl rounded-lg sm:h-12" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </section>

        <section className="mb-9 grid gap-4 lg:grid-cols-[1.3fr_.7fr]">
          <div className="rounded-[28px] bg-ink-900 p-5 sm:p-7">
            <Skeleton className="mb-4 h-3 w-28 bg-white/15" />
            <Skeleton className="mb-3 h-11 w-56 bg-white/15" />
            <Skeleton className="mb-6 h-4 w-64 max-w-full bg-white/10" />
            <Skeleton className="mb-5 h-2.5 w-full rounded-full bg-white/15" />
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Skeleton className="h-16 w-full rounded-2xl bg-white/10" />
              <Skeleton className="h-16 w-full rounded-2xl bg-white/10" />
              <Skeleton className="h-16 w-full rounded-2xl bg-white/10" />
            </div>
          </div>
          <div className="rounded-[28px] border border-warmborder bg-white p-5 sm:p-6">
            <Skeleton className="mb-5 h-3 w-28" />
            <div className="mb-5 grid grid-cols-2 gap-4">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
            <Skeleton className="mb-3 h-2 w-full rounded-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </section>

        <section className="mb-10">
          <div className="mb-4 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-52" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-[28px] border border-warmborder bg-white p-4">
                <Skeleton className="mb-4 h-4 w-28" />
                <Skeleton className="mb-3 h-3 w-full" />
                <Skeleton className="mb-3 h-3 w-4/5" />
                <Skeleton className="h-9 w-24 rounded-lg" />
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Loading mess listings">
          <div className="mb-5 space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-8 w-64" />
          </div>
          <div className="mb-6 grid gap-4 rounded-[28px] border border-warmborder bg-white p-4 sm:grid-cols-2">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-[28px] border border-warmborder bg-white">
                <Skeleton className="aspect-[16/9] w-full rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="mt-5 h-9 w-28" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
