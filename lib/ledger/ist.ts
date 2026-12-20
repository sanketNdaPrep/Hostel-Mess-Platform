/**
 * Asia/Kolkata (IST) calendar helpers. IST has no daylight saving, so the offset
 * is a constant +05:30. Always call these on the server; the `now` parameter
 * exists so tests can pass fixed instants.
 */
const TIME_ZONE = 'Asia/Kolkata'

export interface IstDateTime {
  /** Calendar date in IST, `YYYY-MM-DD`. */
  date: string
  /** Wall-clock time in IST, 24-hour `HH:MM:SS` (midnight is `00:00:00`). */
  time: string
}

export function getIstDateTime(now: Date = new Date()): IstDateTime {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)

  const value = (type: string) => parts.find((part) => part.type === type)?.value
  const year = value('year')
  const month = value('month')
  const day = value('day')
  const hour = value('hour')
  const minute = value('minute')
  const second = value('second')

  if (!year || !month || !day || !hour || !minute || !second) {
    throw new Error('Could not determine the current IST date and time.')
  }

  return { date: year + '-' + month + '-' + day, time: hour + ':' + minute + ':' + second }
}

export function getIstDate(now: Date = new Date()): string {
  return getIstDateTime(now).date
}

/** Adds whole days to a `YYYY-MM-DD` calendar date (no time zone involved). */
export function addDaysToIstDate(isoDate: string, amount: number): string {
  const parts = isoDate.split('-').map(Number)
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + amount)).toISOString().slice(0, 10)
}

/** ISO weekday of a `YYYY-MM-DD` calendar date: 1 = Monday … 7 = Sunday. */
export function isoWeekdayOfIstDate(isoDate: string): number {
  const parts = isoDate.split('-').map(Number)
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()
  return day === 0 ? 7 : day
}
