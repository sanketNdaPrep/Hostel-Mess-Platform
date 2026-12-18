'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import InstallAppButton from '@/components/InstallAppButton'

/** Pages that draw their own header (and bottom navigation) hide the site-wide one. */
const OWN_HEADER_PREFIXES = ['/student-dashboard', '/owner-dashboard']

export function SiteHeader() {
  const pathname = usePathname()
  if (OWN_HEADER_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'))) return null

  return (
    <header
      className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-white px-4 py-2 sm:px-6"
      style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}
    >
      <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-3 font-bold text-[var(--ink)] no-underline">
        <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-xs font-bold tracking-wider text-[var(--accent-dark)]">
          HM
        </span>
        <span className="truncate">Hostel Mess Platform</span>
      </Link>
      <InstallAppButton />
    </header>
  )
}
