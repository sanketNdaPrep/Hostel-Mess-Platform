import { addDaysToIstDate } from '@/lib/ledger/ist'

export { addDaysToIstDate as addDays, isoWeekdayOfIstDate as isoWeekday } from '@/lib/ledger/ist'

/** True for a real calendar date written `YYYY-MM-DD` (no 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** Whole days from `from` to `to` (negative when `to` is earlier). Both must be valid dates. */
export function daysBetween(from: string, to: string): number {
  const a = from.split('-').map(Number)
  const b = to.split('-').map(Number)
  const ms = Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])
  return Math.round(ms / 86400000)
}

/** Adds calendar months, keeping the day of the month or clamping to the month's last day (31 Jan + 1 = 28 Feb). */
export function addMonthsClamped(isoDate: string, months: number): string {
  const parts = isoDate.split('-').map(Number)
  const total = parts[1] - 1 + months
  const year = parts[0] + Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const day = Math.min(parts[2], lastDay)
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
}

/** The last day of a plan that starts on `startDate` and runs `months` calendar months. */
export function lastDayOfMonths(startDate: string, months: number): string {
  return addDaysToIstDate(addMonthsClamped(startDate, months), -1)
}
