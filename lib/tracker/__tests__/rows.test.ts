import { describe, expect, it } from 'vitest'
import { buildTrackerInput, type TrackerAwayRow, type TrackerRow, type TrackerSlotRow } from '@/lib/tracker/rows'

const tracker: TrackerRow = {
  id: 't1',
  mess_id: null,
  mess_name: 'My mess',
  service_type: 'mess_dine_in',
  start_date: '2026-12-01',
  plan_unit: 'meals',
  plan_quantity: 60,
  skips_extend_plan: true,
  price_paid_minor: 350000,
  status: 'active',
}

describe('buildTrackerInput', () => {
  it('maps the plan, slots and away rows of this tracker only', () => {
    const slots: TrackerSlotRow[] = [
      { tracker_id: 't1', weekday: 1, meal_type: 'lunch' },
      { tracker_id: 't2', weekday: 2, meal_type: 'dinner' },
    ]
    const away: TrackerAwayRow[] = [
      { id: 'a1', tracker_id: 't1', from_date: '2026-12-05', to_date: '2026-12-06', meal_type: null, reason: 'Home' },
      { id: 'a2', tracker_id: 't2', from_date: '2026-12-09', to_date: '2026-12-09', meal_type: 'lunch', reason: null },
    ]
    expect(buildTrackerInput(tracker, slots, away, '2026-12-10')).toEqual({
      plan: { startDate: '2026-12-01', planUnit: 'meals', planQuantity: 60, skipsExtendPlan: true, pricePaidMinor: 350000 },
      slots: [{ weekday: 1, mealType: 'lunch' }],
      away: [{ id: 'a1', fromDate: '2026-12-05', toDate: '2026-12-06', mealType: null, reason: 'Home' }],
      today: '2026-12-10',
    })
  })

  it('drops rows with unknown meal types and refuses an unknown plan unit', () => {
    const slots: TrackerSlotRow[] = [{ tracker_id: 't1', weekday: 1, meal_type: 'snack' }]
    const away: TrackerAwayRow[] = [{ id: 'a3', tracker_id: 't1', from_date: '2026-12-05', to_date: '2026-12-05', meal_type: 'snack', reason: null }]
    const built = buildTrackerInput(tracker, slots, away, '2026-12-10')
    expect(built?.slots).toEqual([])
    expect(built?.away).toEqual([])
    expect(buildTrackerInput({ ...tracker, plan_unit: 'weeks' }, [], [], '2026-12-10')).toBeNull()
  })
})
