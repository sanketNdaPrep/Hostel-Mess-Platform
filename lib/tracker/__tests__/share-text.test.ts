import { describe, expect, it } from 'vitest'
import { buildShareText, whatsappShareUrl } from '@/lib/tracker/share-text'
import type { TrackerOverview } from '@/lib/tracker/fetch'
import { calculateTrackerSummary } from '@/lib/tracker/summary'
import type { TrackerAway, TrackerInput } from '@/lib/tracker/types'

function overview(away: TrackerAway[], price: number | null = 350000): TrackerOverview {
  const input: TrackerInput = {
    plan: { startDate: '2026-12-14', planUnit: 'meals', planQuantity: 60, skipsExtendPlan: true, pricePaidMinor: price },
    slots: [1, 2, 3, 4, 5, 6].flatMap((weekday) => [{ weekday, mealType: 'lunch' as const }, { weekday, mealType: 'dinner' as const }]),
    away,
    today: '2026-12-31',
  }
  return { id: 't1', messId: null, messName: 'Maa Annapurna Tiffin', serviceType: 'tiffin_delivery', input, summary: calculateTrackerSummary(input) }
}

describe('buildShareText', () => {
  it('lists the numbers and the self-tracked disclaimer', () => {
    const text = buildShareText(overview([]), '2026-12-31')
    expect(text).toContain('My tiffin: Maa Annapurna Tiffin')
    expect(text).toContain('Tiffin is delivered to me · Lunch, Dinner · Mon to Sat · 60 meals from 14 Dec 2026')
    expect(text).toContain('Plan ends: ')
    expect(text).toContain('Meals left: ')
    expect(text).toContain('Tracked by me, not verified by the mess.')
    expect(text).not.toContain('Away coming up')
  })

  it('never includes reasons or the price', () => {
    const text = buildShareText(
      overview([{ fromDate: '2027-01-02', toDate: '2027-01-02', mealType: 'dinner', reason: 'Secret surprise trip' }]),
      '2026-12-31',
    )
    expect(text).not.toContain('Secret surprise trip')
    expect(text).not.toContain('3,500')
    expect(text).not.toContain('3500')
    expect(text).toContain('Away coming up:')
    expect(text).toContain('- 2 Jan 2027 (Dinner)')
  })

  it('lists only upcoming or ongoing away entries, in date order, with a cap', () => {
    const entries: TrackerAway[] = [
      { fromDate: '2026-12-20', toDate: '2026-12-21', mealType: null, reason: null },
      { fromDate: '2027-01-10', toDate: '2027-01-12', mealType: null, reason: 'x' },
      { fromDate: '2027-01-02', toDate: '2027-01-02', mealType: 'lunch', reason: 'x' },
      ...[3, 4, 5, 6, 7].map((day) => ({ fromDate: '2027-02-0' + day, toDate: '2027-02-0' + day, mealType: 'lunch' as const, reason: null })),
    ]
    const text = buildShareText(overview(entries), '2026-12-31')
    expect(text).not.toContain('20 Dec 2026')
    expect(text.indexOf('2 Jan 2027')).toBeLessThan(text.indexOf('10 Jan 2027'))
    expect(text).toContain('- 10 Jan 2027 to 12 Jan 2027 (All meals)')
    expect(text).toContain('- and 2 more')
  })
})

describe('whatsappShareUrl', () => {
  it('encodes the text so line breaks and symbols survive', () => {
    const url = whatsappShareUrl('Plan ends: 21 Jan 2027\n& more')
    expect(url).toBe('https://wa.me/?text=Plan%20ends%3A%2021%20Jan%202027%0A%26%20more')
  })
})
