export const MINUTES_PER_DAY = 1440

export const daysIn = (year: number) => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000

export const minuteOfYear = (iso: string, year: number, offsetMinutes: number) =>
  Math.floor(Date.parse(iso) / 60_000) + offsetMinutes - Date.UTC(year, 0, 1) / 60_000

const localDate = (minute: number, year: number) => new Date(Date.UTC(year, 0, 1) + minute * 60_000)

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return (minute: number, year: number) => format.format(localDate(minute, year))
}

export const dayLabel = formatter({ day: 'numeric', month: 'short' })
export const monthLabel = formatter({ month: 'long' })
export const clockLabel = formatter({ hour: 'numeric', minute: '2-digit', hour12: true })

export const monthStarts = (year: number) =>
  Array.from({ length: 12 }, (_, m) => (Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / 86_400_000)

export const dayOf = (minute: number) => Math.floor(minute / MINUTES_PER_DAY)
