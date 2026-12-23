/** Cron expressions as Linux reads them: five fields, and names such as @daily. */
import { listText, Problem } from './problem'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const FIELDS = [
  { name: 'minute', min: 0, max: 59, names: [] as string[] },
  { name: 'hour', min: 0, max: 23, names: [] },
  { name: 'day of the month', min: 1, max: 31, names: [] },
  { name: 'month', min: 1, max: 12, names: MONTHS.map((m) => m.slice(0, 3).toLowerCase()) },
  { name: 'day of the week', min: 0, max: 7, names: DAYS.map((d) => d.slice(0, 3).toLowerCase()) },
]
const SHORT: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' }

export interface Field { raw: string; values: number[]; star: boolean }
export interface Cron { fields: [Field, Field, Field, Field, Field] }

function readField(raw: string, i: number): Field {
  const f = FIELDS[i], values = new Set<number>()
  const number = (t: string): number => {
    const named = f.names.indexOf(t.toLowerCase())
    if (named >= 0) return named + (i === 3 ? 1 : 0)
    if (!/^\d+$/.test(t)) throw new Problem(/^[LW#?]|[LW#]$/i.test(t) ? `“${t}” is from Quartz and AWS. Cron on Linux doesn’t know it.` : `“${t || raw}” isn’t a ${f.name}.`)
    const n = Number(t)
    if (n < f.min || n > f.max) throw new Problem(`The ${f.name} goes from ${f.min} to ${f.max}, so ${n} doesn’t fit.`)
    return n
  }
  for (const part of raw.split(',')) {
    const [range, step, extra] = part.split('/')
    if (extra !== undefined || (step !== undefined && !/^[1-9]\d*$/.test(step))) throw new Problem(`“${part}” isn’t a step. Write it like */15.`)
    const by = step ? Number(step) : 1
    let from: number, to: number
    if (range === '*') { from = f.min; to = i === 4 ? 6 : f.max }
    else if (/^[^-]+-[^-]+$/.test(range)) {
      const [a, b] = range.split('-')
      from = number(a); to = number(b)
      // Friday to Sunday: 0 at the end of a range means the Sunday after
      if (i === 4 && to === 0 && from > 0) to = 7
      if (from > to) throw new Problem(`The range ${range} runs backwards. Split it in two, like ${i === 4 ? '5-6,0-1' : `${from}-${f.max},${f.min}-${to}`}.`)
    } else { from = number(range); to = step ? f.max : from }
    for (let n = from; n <= to; n += by) values.add(i === 4 ? n % 7 : n)
  }
  return { raw, values: [...values].sort((a, b) => a - b), star: raw.startsWith('*') }
}

export function readCron(text: string): Cron {
  const s = text.trim()
  if (!s) throw new Problem('Type a cron expression, like 0 9 * * 1-5.')
  if (/^@reboot$/i.test(s)) throw new Problem('@reboot runs once, when the computer starts. It has no times to show.')
  if (s.startsWith('@') && !SHORT[s.toLowerCase()]) throw new Problem(`“${s}” isn’t a name cron knows. Try @daily or @hourly.`)
  const parts = (SHORT[s.toLowerCase()] ?? s).split(/\s+/)
  if (parts.length === 6 || parts.length === 7) throw new Problem(`This has ${parts.length} fields. Cron on Linux has five: minute, hour, day, month and day of the week. With seconds or a year, it’s for Quartz, Spring or AWS.`)
  if (parts.length !== 5) throw new Problem(`Cron needs five fields: minute, hour, day, month and day of the week. This has ${parts.length}.`)
  return { fields: parts.map(readField) as Cron['fields'] }
}

const two = (n: number) => String(n).padStart(2, '0')
/** "Monday to Friday" for three or more in a row, otherwise a list. */
function names(values: number[], name: (n: number) => string): string {
  const run = values.length > 2 && values.every((v, i) => !i || v === values[i - 1] + 1)
  return run ? `${name(values[0])} to ${name(values.at(-1)!)}` : listText(values.map(name))
}
const stepOf = (f: Field) => { const m = /^\*\/(\d+)$/.exec(f.raw); return m ? Number(m[1]) : null }

export function describeCron({ fields: [minute, hour, day, month, weekday] }: Cron): string {
  const everyHour = hour.values.length === 24, everyMinute = minute.values.length === 60
  let when: string
  if (minute.values.length === 1 && !everyHour && hour.values.length <= 6 && !(stepOf(hour) && hour.values.length > 4)) when = `At ${listText(hour.values.map((h) => `${two(h)}:${two(minute.values[0])}`))}`
  else {
    const m = stepOf(minute), h = stepOf(hour)
    if (everyMinute) when = 'Every minute'
    else if (m && minute.values.length > 1) when = 60 % m ? `Every ${m} minutes, starting again at each full hour` : `Every ${m} minutes`
    else when = `At ${minute.values.length === 1 ? 'minute' : 'minutes'} ${names(minute.values, String)}${everyHour ? ' of every hour' : ''}`
    if (!everyHour) {
      const run = hour.values.every((x, i) => !i || x === hour.values[i - 1] + 1)
      when += h && hour.values.length > 1 ? (24 % h ? `, in every ${h}${h === 2 ? 'nd' : h === 3 ? 'rd' : 'th'} hour from midnight` : `, every ${h} hours`) : run ? `, from ${two(hour.values[0])}:00 to ${two(hour.values.at(-1)!)}:59` : `, in the hours from ${listText(hour.values.map((x) => `${two(x)}:00`))}`
    }
  }
  const onDay = day.values.length < 31 ? `on ${day.values.length === 1 ? 'day' : 'days'} ${names(day.values, String)} of the month` : ''
  const week = [...weekday.values.filter((d) => d), ...weekday.values.filter((d) => !d)]
  const weekRun = week.length > 2 && week.every((d, i) => !i || (d || 7) === (week[i - 1] || 7) + 1)
  const onWeekday = weekday.values.length < 7 ? `on ${weekRun ? `${DAYS[week[0]]} to ${DAYS[week.at(-1)!]}` : listText(week.map((d) => DAYS[d]))}` : ''
  const both = onDay && onWeekday ? (day.star || weekday.star ? `${onDay}, if it’s ${onWeekday.slice(3)}` : `${onDay}, and also ${onWeekday}`) : onDay || onWeekday
  const inMonth = month.values.length < 12 ? `in ${names(month.values, (m) => MONTHS[m - 1])}` : ''
  const tail = [both, inMonth].filter(Boolean).join(', ')
  return `${when}, ${tail || 'every day'}.`.replace(/^(Every (?:minute|\d+ minutes)|At minutes? [^,]* of every hour), every day\.$/, '$1.')
}

/** The next times it runs. Hours skipped when clocks go forward are skipped here too. */
export function nextRuns({ fields: [minute, hour, day, month, weekday] }: Cron, from: Date, count: number, utc = false): Date[] {
  const out: Date[] = []
  const y = utc ? from.getUTCFullYear() : from.getFullYear(), mo = utc ? from.getUTCMonth() : from.getMonth(), d = utc ? from.getUTCDate() : from.getDate()
  // 29 February can be eight years away (2096 to 2104)
  for (let i = 0; i < 366 * 9 && out.length < count; i++) {
    const date = new Date(Date.UTC(y, mo, d + i)), dm = date.getUTCDate(), m0 = date.getUTCMonth(), yy = date.getUTCFullYear()
    if (!month.values.includes(m0 + 1)) continue
    const a = day.values.includes(dm), b = weekday.values.includes(date.getUTCDay())
    // Cron's oldest surprise: with both days set, either one is enough, unless one starts with *
    if (!(day.star || weekday.star ? a && b : a || b)) continue
    for (const h of hour.values) for (const mi of minute.values) {
      const t = utc ? new Date(Date.UTC(yy, m0, dm, h, mi)) : new Date(yy, m0, dm, h, mi)
      if (!utc && (t.getHours() !== h || t.getMinutes() !== mi)) continue
      if (t > from && out.length < count) out.push(t)
    }
  }
  return out
}
