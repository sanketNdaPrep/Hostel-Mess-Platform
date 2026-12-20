import { Skeleton } from '@/components/ui/skeleton'

export default function MessDetailLoading() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-4 sm:px-6 sm:pt-6" aria-label="Loading mess details" aria-busy="true">
      <Skeleton className="h-11 w-40" />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Skeleton className="aspect-[16/9] w-full rounded-none" />
        <div className="space-y-4 p-5 sm:p-6">
          <Skeleton className="h-8 w-2/3" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-28" />
          </div>
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-6 w-36" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    </main>
  )
}
