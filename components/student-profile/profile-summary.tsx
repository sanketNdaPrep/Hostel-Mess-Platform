import { CircleDollarSign, ReceiptText, ShieldAlert, Store, UtensilsCrossed } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatInr } from '@/lib/discovery/format'
import type { StudentProfileData } from '@/lib/profile/fetch-student-profile'
import { formatMemberSince } from '@/lib/profile/student-profile'
import { profileDisplayName, profileInitial } from '@/lib/profile/identity'

function Tile({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-warmborder bg-white p-4 shadow-sm">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">{icon}</span>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{label}</p>
      <p className="truncate font-display text-2xl font-extrabold tracking-tight text-ink-950">{value}</p>
      {note ? <p className="text-xs leading-5 text-ink-500">{note}</p> : null}
    </div>
  )
}

/** Who you are, plus four numbers that sum up your account. */
export function ProfileSummary({ data }: { data: StudentProfileData }) {
  const memberSince = formatMemberSince(data.memberSince)
  return (
    <section aria-labelledby="profile-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4 rounded-[28px] bg-ink-900 p-5 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-7">
        <span
          aria-hidden="true"
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-400 font-display text-3xl font-extrabold text-ink-950"
        >
          {profileInitial(data.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="profile-heading" className="truncate font-display text-2xl font-extrabold tracking-tight">
            {profileDisplayName(data.fullName)}
          </h2>
          {data.email ? <p className="mt-0.5 truncate text-sm text-stone-300">{data.email}</p> : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">Student</span>
            {memberSince ? <span className="text-xs text-stone-300">Member since {memberSince}</span> : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={<Store className="h-5 w-5" aria-hidden="true" />} label="Messes joined" value={String(data.messesJoined)} />
        <Tile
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
        <Tile
          icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
          label="Meals left"
          value={data.mealsLeft === null ? '—' : String(data.mealsLeft)}
          note={data.plans.length === 0 ? 'No active plan' : data.mealsLeft === null ? 'Not available right now' : 'Across your active plans'}
        />
        <Tile
          icon={data.openDisputes > 0 ? <ShieldAlert className="h-5 w-5" aria-hidden="true" /> : <ReceiptText className="h-5 w-5" aria-hidden="true" />}
          label="Open disputes"
          value={String(data.openDisputes)}
          note={data.openDisputes > 0 ? 'Waiting for a decision' : 'Nothing waiting'}
        />
      </div>
    </section>
  )
}
