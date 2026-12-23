import { Problem } from './problem'

export type Unit = 'auto' | 's' | 'ms' | 'us' | 'ns'
export const UNIT_NAMES: Record<Exclude<Unit, 'auto'>, string> = { s: 'seconds', ms: 'milliseconds', us: 'microseconds', ns: 'nanoseconds' }
export interface Moment { ms: number; readAs: string }

const LIMIT = 8.64e15
/** A Unix timestamp in any usual unit, or a date as text. A date without a zone is in the person's own. */
export function readTime(text: string, unit: Unit = 'auto'): Moment {
  const s = text.trim()
  if (!s) throw new Problem('Type a timestamp or a date.')
  if (/^now$/i.test(s)) return { ms: Date.now(), readAs: 'the time now' }
  if (/^[+-]?\d+(\.\d+)?$/.test(s)) {
    const size = s.replace(/^[+-]/, '').replace(/\..*$/, '').length
    const u = unit === 'auto' ? (size <= 11 ? 's' : size <= 14 ? 'ms' : size <= 17 ? 'us' : 'ns') : unit
    const ms = Math.floor(u === 's' ? Math.round(Number(s) * 1e6) / 1e3 : u === 'ms' ? Number(s) : Number(s) / (u === 'us' ? 1e3 : 1e6))
    if (Math.abs(ms) > LIMIT) throw new Problem(`That many ${UNIT_NAMES[u]} is further than dates can go. Try a smaller unit.`)
    return { ms, readAs: `${UNIT_NAMES[u]} since 1970` }
  }
  const iso = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,](\d+))?)?)?\s*(Z|[+-]\d\d(?::?\d\d)?)?$/i.exec(s)
  if (iso) {
    const [, y, mo, d, h = '00', mi = '00', sec = '00', frac = '', zone] = iso
    const real = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)))
    if (real.getUTCMonth() !== Number(mo) - 1 || real.getUTCDate() !== Number(d) || Number(h) > 23 || Number(mi) > 59 || Number(sec) > 59) throw new Problem('There’s no such date or time.')
    const offset = !zone ? '' : /^z$/i.test(zone) ? 'Z' : zone.length === 3 ? `${zone}:00` : zone.replace(/^(...):?(..)$/, '$1:$2')
    const ms = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${sec}.${frac.slice(0, 3).padEnd(3, '0')}${offset}`)
    if (Number.isNaN(ms)) throw new Problem('There’s no such date or time.')
    return { ms, readAs: zone ? 'a date with its time zone' : 'a date in your own time zone' }
  }
  const ms = Date.parse(s)
  if (Number.isNaN(ms) || !/\d/.test(s)) throw new Problem('This can’t be read as a time. Try 1766448000, 2026-12-23 09:30 or 2026-12-23T09:30:00Z.')
  return { ms, readAs: /(gmt|utc|[+-]\d{4}|z)\s*(\(.*\))?$/i.test(s) ? 'a date with its time zone' : 'a date in your own time zone' }
}

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
export const zones = (): string[] => ['UTC', ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'UTC')]

// Making a formatter is slow, and clocks ask every second
const readers = new Map<string, Intl.DateTimeFormat>()
/** What a clock on the wall says in a zone. */
export function fields(ms: number, zone: string) {
  let reader = readers.get(zone)
  if (!reader) readers.set(zone, reader = new Intl.DateTimeFormat('en-GB', { timeZone: zone, calendar: 'gregory', era: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }))
  const p = Object.fromEntries(reader.formatToParts(ms).map((x) => [x.type, x.value]))
  return { y: p.era === 'BC' ? 1 - Number(p.year) : Number(p.year), mo: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) }
}

/** 2026-12-23T15:00:00+05:30 */
export function isoIn(ms: number, zone: string): string {
  if (zone === 'UTC') return new Date(ms).toISOString().replace('.000Z', 'Z')
  const f = fields(ms, zone), whole = Math.floor(ms / 1000) * 1000
  const wall = new Date(0); wall.setUTCFullYear(f.y, f.mo - 1, f.d); wall.setUTCHours(f.h, f.mi, f.s, ms - whole)
  const off = Math.round((wall.getTime() - ms) / 60000), two = (n: number) => String(n).padStart(2, '0')
  return `${wall.toISOString().replace(/(\.000)?Z$/, '')}${off < 0 ? '-' : '+'}${two(Math.floor(Math.abs(off) / 60))}:${two(Math.abs(off) % 60)}`
}

export const longIn = (ms: number, zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).format(ms)

export function relative(ms: number, now = Date.now()): string {
  const f = new Intl.RelativeTimeFormat('en-GB', { numeric: 'always' }), d = (ms - now) / 1000, a = Math.abs(d)
  if (a < 1) return 'now'
  // Counted in hours, not by the calendar: “tomorrow” would be wrong for 46 hours
  for (const [unit, size] of [['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60]] as const) if (a >= size) return f.format(Math.round(d / size), unit)
  return f.format(Math.trunc(d), 'second')
}

/** The ISO week, Monday first: 2026-W52 */
export function week(ms: number, zone: string): string {
  const { y, mo, d } = fields(ms, zone), t = new Date(Date.UTC(y, mo - 1, d))
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)).padStart(2, '0')}`
}
