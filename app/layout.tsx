import './globals.css'
import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import InstallAppButton from '@/components/InstallAppButton'
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration'
import { PageTransition } from '@/components/PageTransition'

export const metadata: Metadata = {
  title: 'Hostel Mess Platform',
  description: 'Discover mess services and manage meals with a verified meal ledger.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Hostel Mess',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-512.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/icon-192.svg',
  },
}

export const viewport: Viewport = {
  themeColor: '#176b63',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-white px-4 py-2 sm:px-6">
          <Link href="/" className="inline-flex min-w-0 items-center gap-3 font-bold text-[var(--ink)] no-underline">
            <span className="inline-grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-xs font-bold tracking-wider text-[var(--accent-dark)]">
              HM
            </span>
            <span className="truncate">Hostel Mess Platform</span>
          </Link>
          <InstallAppButton />
        </header>
        <ServiceWorkerRegistration />
        <PageTransition>{children}</PageTransition>
      </body>
    </html>
  )
}
