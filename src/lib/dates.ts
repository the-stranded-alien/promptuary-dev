/** Counting days on the calendar. Dates are 2026-12-23, and days are whole, so clock changes don't matter. */
import { Problem } from './problem'

const DAY = 86400000
export const WEEKENDS = { 'sat-sun': [6, 0], 'fri-sat': [5, 6], sun: [0], none: [] } as const
export type Weekend = keyof typeof WEEKENDS

export function readDate(text: string): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text)
  const t = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN
  if (!m || new Date(t).toISOString().slice(0, 10) !== text) throw new Problem('Choose a date.')
  return t / DAY
}
export const writeDate = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)
export const longDate = (day: number) => new Date(day * DAY).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const weekday = (day: number) => (((day + 4) % 7) + 7) % 7
const works = (day: number, weekend: Weekend) => !(WEEKENDS[weekend] as readonly number[]).includes(weekday(day))

/** A month later on the same day, or on the month's last day when it's shorter. */
function addMonths(day: number, months: number): number {
  const d = new Date(day * DAY), first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return first.getTime() / DAY + Math.min(d.getUTCDate(), last) - 1
}

export interface Between { days: number; workdays: number; years: number; months: number; rest: number; backwards: boolean }
/** From one date to another. `both` counts the last day too. */
export function between(a: string, b: string, { both = false, weekend = 'sat-sun' as Weekend } = {}): Between {
  let from = readDate(a), to = readDate(b)
  const backwards = to < from
  if (backwards) [from, to] = [to, from]
  if (both) to++
  const days = to - from
  // Whole weeks at once, then the few days left
  let workdays = Math.floor(days / 7) * (7 - WEEKENDS[weekend].length)
  for (let d = from + Math.floor(days / 7) * 7; d < to; d++) if (works(d, weekend)) workdays++
  let all = 0
  while (addMonths(from, all + 1) <= to) all++
  return { days, workdays, years: Math.floor(all / 12), months: all % 12, rest: to - addMonths(from, all), backwards }
}

export interface Step { years: number; months: number; weeks: number; days: number; workdays: number }
export function move(start: string, by: Step, sign: 1 | -1, weekend: Weekend = 'sat-sun'): string {
  if (Object.values(by).some((n) => !Number.isInteger(n) || Math.abs(n) > 100000)) throw new Problem('Use whole numbers up to 100,000.')
  let day = addMonths(readDate(start), sign * (by.years * 12 + by.months)) + sign * (by.weeks * 7 + by.days)
  let left = Math.abs(by.workdays)
  const way = Math.sign(by.workdays) * sign
  while (left > 0) { day += way; if (works(day, weekend)) left-- }
  if (day < -719162 || day > 2932896) throw new Problem('That’s outside the years 1 to 9999.')
  return writeDate(day)
}
export function dayFacts(text: string): { week: string; dayOfYear: number; left: number; quarter: number } {
  const day = readDate(text), d = new Date(day * DAY), y = d.getUTCFullYear(), first = Date.UTC(y, 0, 1) / DAY, next = Date.UTC(y + 1, 0, 1) / DAY
  const thursday = new Date((day + 4 - (weekday(day) || 7)) * DAY), ty = thursday.getUTCFullYear()
  return { week: `${ty}-W${String(Math.ceil(((thursday.getTime() - Date.UTC(ty, 0, 1)) / DAY + 1) / 7)).padStart(2, '0')}`, dayOfYear: day - first + 1, left: next - day - 1, quarter: Math.floor(d.getUTCMonth() / 3) + 1 }
}
