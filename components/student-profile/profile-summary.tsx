import { CircleDollarSign, ReceiptText, ShieldAlert, Store, UtensilsCrossed } from 'lucide-react'
import { StatTile } from '@/components/ui/stat-tile'
import { formatInr } from '@/lib/discovery/format'
import type { StudentProfileData } from '@/lib/profile/fetch-student-profile'
import { formatMemberSince } from '@/lib/profile/student-profile'
import { profileDisplayName } from '@/lib/profile/identity'
import { Avatar } from '@/components/account/avatar'
import { AvatarControls } from '@/components/account/avatar-controls'

/** Who you are, plus four numbers that sum up your account. */
export function ProfileSummary({ data, userId, avatarUrl }: { data: StudentProfileData; userId: string; avatarUrl: string | null }) {
  const memberSince = formatMemberSince(data.memberSince)
  return (
    <section aria-labelledby="profile-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4 rounded-[28px] bg-ink-900 p-5 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-7">
        <Avatar name={data.fullName} url={avatarUrl} />
        <div className="min-w-0 flex-1">
          <h2 id="profile-heading" className="truncate font-display text-2xl font-extrabold tracking-tight">
            {profileDisplayName(data.fullName)}
          </h2>
          {data.email ? <p className="mt-0.5 truncate text-sm text-white/70">{data.email}</p> : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">Student</span>
            {memberSince ? <span className="text-xs text-white/70">Member since {memberSince}</span> : null}
          </div>
          <AvatarControls userId={userId} hasPicture={avatarUrl !== null} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={<Store className="h-5 w-5" aria-hidden="true" />} label="Messes joined" value={String(data.messesJoined)} />
        <StatTile
          icon={<CircleDollarSign className="h-5 w-5" aria-hidden="true" />}
          label="Payments confirmed"
          value={formatInr(data.confirmedTotalMinor)}
          note={
            data.confirmedCount === 0
              ? 'Nothing confirmed yet'
              : data.confirmedCount + (data.confirmedCount === 1 ? ' plan' : ' plans') + ' confirmed by owners' +
                (data.confirmedSkippedOtherCurrency ? ' (some are in another currency and not added)' : '')
          }
        />
        <StatTile
          icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
          label="Meals left"
          value={data.mealsLeft === null ? '—' : String(data.mealsLeft)}
          note={data.plans.length === 0 ? 'No active plan' : data.mealsLeft === null ? 'Not available right now' : 'Across your active plans'}
        />
        <StatTile
          icon={data.openDisputes > 0 ? <ShieldAlert className="h-5 w-5" aria-hidden="true" /> : <ReceiptText className="h-5 w-5" aria-hidden="true" />}
          label="Open disputes"
          value={String(data.openDisputes)}
          note={data.openDisputes > 0 ? 'Waiting for a decision' : 'Nothing waiting'}
        />
      </div>
    </section>
  )
}
