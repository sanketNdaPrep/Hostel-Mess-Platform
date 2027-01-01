import { formatMemberSince } from '@/lib/profile/student-profile'
import { profileDisplayName } from '@/lib/profile/identity'
import { Avatar } from '@/components/account/avatar'
import { AvatarControls } from '@/components/account/avatar-controls'
import type { OwnerProfileData } from '@/lib/profile/fetch-owner-profile'

/** Who the owner is: name, email, role and join date. */
export function OwnerIdentity({ data, userId, avatarUrl }: { data: OwnerProfileData; userId: string; avatarUrl: string | null }) {
  const memberSince = formatMemberSince(data.memberSince)
  return (
    <section aria-labelledby="owner-profile-heading">
      <div className="flex flex-wrap items-center gap-4 rounded-[28px] bg-ink-900 p-5 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-7">
        <Avatar name={data.fullName} url={avatarUrl} />
        <div className="min-w-0 flex-1">
          <h2 id="owner-profile-heading" className="truncate font-display text-2xl font-extrabold tracking-tight">
            {profileDisplayName(data.fullName)}
          </h2>
          {data.email ? <p className="mt-0.5 truncate text-sm text-white/70">{data.email}</p> : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">Mess owner</span>
            {memberSince ? <span className="text-xs text-white/70">Member since {memberSince}</span> : null}
          </div>
          <AvatarControls userId={userId} hasPicture={avatarUrl !== null} />
        </div>
      </div>
    </section>
  )
}
