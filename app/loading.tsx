import { Skeleton } from '@/components/ui/skeleton'

// Shown while any route without its own loading.tsx (home, login, register, access-denied) is rendering.
export default function RootLoading() {
  return (
    <main
      className="grid min-h-[60vh] place-items-center px-4 py-12"
      aria-label="Loading"
      aria-busy="true"
    >
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      </div>
    </main>
  )
}
