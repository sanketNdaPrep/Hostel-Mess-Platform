import Link from 'next/link'
import { LogoMark } from '@/components/brand/logo'
import InstallAppButton from '@/components/InstallAppButton'
import { ProfileMenu } from '@/components/shell/profile-menu'

/** Header for owner pages that are not the main dashboard: logo home link plus the profile button. */
export function OwnerProfileHeader({ ownerName }: { ownerName: string | null }) {
  return (
    <header className="sticky top-0 z-30 border-b border-warmborder bg-canvas/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/owner-dashboard" className="flex min-w-0 items-center gap-3 no-underline">
          <LogoMark size={40} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-ink-900">HostelMess</span>
            <span className="block text-[11px] font-medium text-ink-500">Owner operations</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <InstallAppButton />
          <ProfileMenu name={ownerName} role="owner" profileHref="/owner-dashboard/profile" />
        </div>
      </div>
    </header>
  )
}
