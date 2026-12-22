import { staggerClass } from '@/lib/motion'
import { MealStatusCell, MealStatusSwatch, MEAL_STATUS_ORDER, type MealStatus } from '@/components/ledger/meal-status'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

// Made-up sample week for the home page. It is labelled as a sample and never read from the database.
const SAMPLE_WEEK: { meal: string; days: MealStatus[] }[] = [
  { meal: 'Breakfast', days: ['served', 'served', 'paused', 'served', 'served', 'locked', 'scheduled'] },
  { meal: 'Lunch', days: ['served', 'served', 'served', 'disputed', 'scheduled', 'scheduled', 'scheduled'] },
  { meal: 'Dinner', days: ['served', 'paused', 'served', 'served', 'paused', 'scheduled', 'scheduled'] },
]

export function LedgerPreview() {
  return (
    <div className="flex flex-wrap items-stretch gap-6">
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-5 rounded-[28px] bg-ink-900 p-7 text-white shadow-[0_24px_48px_-16px_rgba(28,25,23,.35)] sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-stone-300">Sample subscription</span>
          <span className="rounded-full bg-leaf-800 px-3 py-1 text-xs font-bold text-leaf-100">Active</span>
        </div>
        <div>
          <p className="text-[13px] text-stone-300">Projected end date</p>
          <p className="mt-1 font-display text-4xl font-extrabold leading-none tracking-tight sm:text-[44px]">Fri, 17 Jan</p>
          <p className="mt-2 text-[13px] text-stone-300">Worked out from the ledger every time you open the page. Never typed in by anyone.</p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-[13px] text-stone-300">
            <span>Meals eaten</span>
            <span className="font-bold tabular-nums text-white">34 of 60</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
            <div className="progress-fill h-full w-[57%] rounded-full bg-brand-400" />
          </div>
          <p className="text-[13px] text-stone-300">4 paused meals added 4 days to the plan.</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-[2_1_480px] flex-col gap-5 rounded-[28px] border border-warmborder bg-white p-6 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xl font-bold">This week</h3>
          <span className="text-[13px] text-ink-500">Sample data</span>
        </div>
        <div>
          <div className="flex flex-col gap-1.5 sm:gap-2">
            <div className="grid grid-cols-[24px_repeat(7,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[84px_repeat(7,minmax(0,1fr))] sm:gap-2" aria-hidden="true">
              <span />
              {DAYS.map((d) => (
                <span key={d} className="text-center text-[11px] font-bold tracking-wide text-ink-500 sm:text-xs">
                  <span className="sm:hidden">{d.charAt(0)}</span>
                  <span className="hidden sm:inline">{d}</span>
                </span>
              ))}
            </div>
            {SAMPLE_WEEK.map((row) => (
              <div key={row.meal} className="grid grid-cols-[24px_repeat(7,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[84px_repeat(7,minmax(0,1fr))] sm:gap-2">
                <span className="text-sm font-semibold text-ink-700">
                  <span aria-hidden="true" className="sm:hidden">{row.meal.charAt(0)}</span>
                  <span className="sr-only sm:not-sr-only">{row.meal}</span>
                </span>
                {row.days.map((status, i) => (
                  <MealStatusCell key={DAYS[i]} status={status} className={'motion-preset-fade motion-duration-300 ' + staggerClass(i)} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-ink-500 sm:hidden">B breakfast, L lunch, D dinner</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-700">
          {MEAL_STATUS_ORDER.map((status) => (
            <li key={status}>
              <MealStatusSwatch status={status} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
