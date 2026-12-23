import type { ReactNode } from 'react'

/** A small card with an icon, a label, one big number and an optional note. Used on both profile pages. */
export function StatTile({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-warmborder bg-white p-4 shadow-sm">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">{icon}</span>
      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.08em] text-ink-500">{label}</p>
      <p className="truncate font-display text-2xl font-extrabold tracking-tight text-ink-950">{value}</p>
      {note ? <p className="text-xs leading-5 text-ink-500">{note}</p> : null}
    </div>
  )
}
