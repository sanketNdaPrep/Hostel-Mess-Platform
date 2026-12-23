import { formatMemberSince } from '@/lib/profile/student-profile'
import { profileDisplayName, profileInitial } from '@/lib/profile/identity'
import type { OwnerProfileData } from '@/lib/profile/fetch-owner-profile'

/** Who the owner is: name, email, role and join date. */
export function OwnerIdentity({ data }: { data: OwnerProfileData }) {
  const memberSince = formatMemberSince(data.memberSince)
  return (
    <section aria-labelledby="owner-profile-heading">
      <div className="flex flex-wrap items-center gap-4 rounded-[28px] bg-ink-900 p-5 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-7">
        <span
          aria-hidden="true"
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-400 font-display text-3xl font-extrabold text-ink-950"
        >
          {profileInitial(data.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="owner-profile-heading" className="truncate font-display text-2xl font-extrabold tracking-tight">
            {profileDisplayName(data.fullName)}
          </h2>
          {data.email ? <p className="mt-0.5 truncate text-sm text-stone-300">{data.email}</p> : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">Mess owner</span>
            {memberSince ? <span className="text-xs text-stone-300">Member since {memberSince}</span> : null}
          </div>
        </div>
      </div>
    </section>
  )
}
