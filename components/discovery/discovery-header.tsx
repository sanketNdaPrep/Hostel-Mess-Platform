import Link from 'next/link'
import { SlidersHorizontal, Utensils } from 'lucide-react'
import InstallAppButton from '@/components/InstallAppButton'
import { StudentSignOutForm } from '@/components/auth/sign-out-form'
import { SubmitButton } from '@/components/ui/submit-button'

export function DiscoveryHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3 no-underline">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Utensils className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
              Hostel Mess Platform
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              Student workspace
            </span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <InstallAppButton />
          <StudentSignOutForm className="hidden sm:block">
          <SubmitButton variant="outline" size="sm" pendingText="Signing out…">
            Sign out
          </SubmitButton>
        </StudentSignOutForm>
        <StudentSignOutForm className="sm:hidden">
          <SubmitButton variant="ghost" size="sm" pendingText="Signing out…">
            Sign out
          </SubmitButton>
        </StudentSignOutForm>
        </div>
      </div>
    </header>
  )
}

export function DiscoveryIntro({
  greeting,
  listingCount,
  mode,
}: {
  greeting: string | undefined
  listingCount: number
  mode: 'fallback' | 'nearby'
}) {
  return (
    <section className="mb-8 flex flex-col gap-5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.19em] text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Student discovery
        </div>
        <h1 className="text-3xl font-bold leading-tight tracking-[-0.045em] text-slate-950 sm:text-4xl lg:text-5xl">
          {greeting ? 'Welcome back, ' + greeting + '.' : 'Your meals, in one place.'}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
          Manage your subscription, review this week’s meals, and discover approved mess services.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600 shadow-sm">
        <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
        {listingCount} {listingCount === 1 ? (mode === 'nearby' ? 'nearby listing' : 'approved listing') : (mode === 'nearby' ? 'nearby listings' : 'approved listings')}
      </div>
    </section>
  )
}
