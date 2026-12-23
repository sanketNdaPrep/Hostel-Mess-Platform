import { Skeleton } from '@/components/ui/skeleton'

export default function StudentProfileLoading() {
  return (
    <main className="min-h-screen bg-background" aria-label="Loading your profile" aria-busy="true">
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
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-48 rounded-lg" />
        </div>
        <div className="grid gap-4">
          <div className="flex items-center gap-4 rounded-[28px] bg-ink-900 p-5 sm:p-7">
            <Skeleton className="h-16 w-16 rounded-full bg-white/15" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-6 w-44 bg-white/15" />
              <Skeleton className="h-3.5 w-56 max-w-full bg-white/10" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-32 rounded-2xl" />)}
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
        <Skeleton className="h-48 rounded-3xl" />
      </div>
    </main>
  )
}
