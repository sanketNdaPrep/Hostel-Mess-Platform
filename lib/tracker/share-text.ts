import { formatDate } from '@/lib/discovery/format'
import type { TrackerOverview } from '@/lib/tracker/fetch'
import { planSizeLabel, scheduleLabel, serviceTypeLabel } from '@/lib/tracker/view'

/** At most this many away entries are listed in the shared text. */
export const SHARE_AWAY_LIMIT = 5

function awayDates(from: string, to: string): string {
  return from === to ? formatDate(from) : formatDate(from) + ' to ' + formatDate(to)
}

/**
 * Plain text a student can paste into WhatsApp (for a parent, a roommate or the mess). It carries the
 * numbers and the away dates, never the reasons or the price, and always says it is self-tracked.
 * `today` is the server's IST date, used only to keep upcoming and recent away dates.
 */
export function buildShareText(tracker: TrackerOverview, today: string): string {
  const { summary, input } = tracker
  const lines: string[] = []

  lines.push('My tiffin: ' + tracker.messName)
  lines.push(
    serviceTypeLabel(tracker.serviceType) + ' · ' + scheduleLabel(input.slots) + ' · ' +
      planSizeLabel(input.plan.planUnit, input.plan.planQuantity) + ' from ' + formatDate(input.plan.startDate),
  )
  lines.push('')

  if (summary.endDate) {
    lines.push('Plan ends: ' + formatDate(summary.endDate))
    if (summary.extendedByDays > 0 && summary.originalEndDate) {
      lines.push(
        '(' + summary.extendedByDays + (summary.extendedByDays === 1 ? ' day' : ' days') + ' later than ' +
          formatDate(summary.originalEndDate) + ' because of skipped meals)',
      )
    }
  } else {
    lines.push('Plan end date: not available')
  }
  if (summary.leftMeals !== null && summary.mealsBought !== null) {
    lines.push('Meals left: ' + summary.leftMeals + ' of ' + summary.mealsBought)
  }
  lines.push('Eaten so far (assumed): ' + summary.eatenMeals)
  lines.push('Skipped: ' + summary.skippedMeals)

  const away = input.away
    .filter((entry) => entry.toDate >= today)
    .slice()
    .sort((a, b) => (a.fromDate < b.fromDate ? -1 : a.fromDate > b.fromDate ? 1 : 0))
  if (away.length > 0) {
    lines.push('')
    lines.push('Away coming up:')
    for (const entry of away.slice(0, SHARE_AWAY_LIMIT)) {
      const meal = entry.mealType ? entry.mealType.charAt(0).toUpperCase() + entry.mealType.slice(1) : 'All meals'
      lines.push('- ' + awayDates(entry.fromDate, entry.toDate) + ' (' + meal + ')')
    }
    if (away.length > SHARE_AWAY_LIMIT) lines.push('- and ' + (away.length - SHARE_AWAY_LIMIT) + ' more')
  }

  lines.push('')
  lines.push('Tracked by me, not verified by the mess.')
  return lines.join('\n')
}

/** The WhatsApp link for a text. It opens WhatsApp with the message ready; nothing is sent from our server. */
export function whatsappShareUrl(text: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(text)
}
