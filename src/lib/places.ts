/** Cities people know, the time zone each is in, and the short names of zones. */
import { fields, localZone, zones } from './time'

export interface Place { id: string; city: string; country: string; zone: string }

// city, country. The first city of a zone stands for it.
const LIST: Record<string, string> = {
  'Pacific/Honolulu': 'Honolulu, Hawaii', 'America/Anchorage': 'Anchorage, Alaska', 'America/Los_Angeles': 'Los Angeles, United States; San Francisco, United States; Seattle, United States; San Diego, United States; Las Vegas, United States; Portland, United States',
  'America/Vancouver': 'Vancouver, Canada', 'America/Tijuana': 'Tijuana, Mexico', 'America/Denver': 'Denver, United States; Salt Lake City, United States', 'America/Phoenix': 'Phoenix, United States', 'America/Edmonton': 'Calgary, Canada; Edmonton, Canada',
  'America/Chicago': 'Chicago, United States; Dallas, United States; Houston, United States; Austin, United States; Minneapolis, United States; New Orleans, United States', 'America/Winnipeg': 'Winnipeg, Canada', 'America/Mexico_City': 'Mexico City, Mexico', 'America/Guatemala': 'Guatemala City, Guatemala', 'America/Costa_Rica': 'San José, Costa Rica',
  'America/New_York': 'New York, United States; Washington DC, United States; Boston, United States; Miami, United States; Atlanta, United States; Philadelphia, United States', 'America/Detroit': 'Detroit, United States', 'America/Toronto': 'Toronto, Canada; Montreal, Canada; Ottawa, Canada', 'America/Bogota': 'Bogotá, Colombia', 'America/Lima': 'Lima, Peru', 'America/Panama': 'Panama City, Panama', 'America/Jamaica': 'Kingston, Jamaica', 'America/Havana': 'Havana, Cuba',
  'America/Halifax': 'Halifax, Canada', 'America/Caracas': 'Caracas, Venezuela', 'America/La_Paz': 'La Paz, Bolivia', 'America/Santiago': 'Santiago, Chile', 'America/Puerto_Rico': 'San Juan, Puerto Rico', 'America/St_Johns': 'St John’s, Canada', 'America/Sao_Paulo': 'São Paulo, Brazil; Rio de Janeiro, Brazil; Brasília, Brazil', 'America/Argentina/Buenos_Aires': 'Buenos Aires, Argentina', 'America/Montevideo': 'Montevideo, Uruguay',
  'Atlantic/Azores': 'Azores, Portugal', 'Atlantic/Reykjavik': 'Reykjavik, Iceland', 'Africa/Accra': 'Accra, Ghana', 'Africa/Casablanca': 'Casablanca, Morocco', 'Europe/London': 'London, United Kingdom; Edinburgh, United Kingdom; Manchester, United Kingdom; Birmingham, United Kingdom; Cardiff, United Kingdom; Belfast, United Kingdom', 'Europe/Dublin': 'Dublin, Ireland', 'Europe/Lisbon': 'Lisbon, Portugal; Porto, Portugal',
  'Europe/Paris': 'Paris, France; Lyon, France', 'Europe/Madrid': 'Madrid, Spain; Barcelona, Spain', 'Europe/Berlin': 'Berlin, Germany; Munich, Germany; Frankfurt, Germany; Hamburg, Germany', 'Europe/Rome': 'Rome, Italy; Milan, Italy', 'Europe/Amsterdam': 'Amsterdam, Netherlands', 'Europe/Brussels': 'Brussels, Belgium', 'Europe/Zurich': 'Zurich, Switzerland; Geneva, Switzerland', 'Europe/Vienna': 'Vienna, Austria', 'Europe/Stockholm': 'Stockholm, Sweden', 'Europe/Oslo': 'Oslo, Norway', 'Europe/Copenhagen': 'Copenhagen, Denmark', 'Europe/Prague': 'Prague, Czechia', 'Europe/Warsaw': 'Warsaw, Poland', 'Europe/Budapest': 'Budapest, Hungary', 'Europe/Belgrade': 'Belgrade, Serbia', 'Africa/Lagos': 'Lagos, Nigeria', 'Africa/Algiers': 'Algiers, Algeria', 'Africa/Tunis': 'Tunis, Tunisia',
  'Europe/Athens': 'Athens, Greece', 'Europe/Helsinki': 'Helsinki, Finland', 'Europe/Kyiv': 'Kyiv, Ukraine', 'Europe/Bucharest': 'Bucharest, Romania', 'Europe/Sofia': 'Sofia, Bulgaria', 'Africa/Cairo': 'Cairo, Egypt', 'Africa/Johannesburg': 'Johannesburg, South Africa; Cape Town, South Africa', 'Asia/Jerusalem': 'Jerusalem, Israel; Tel Aviv, Israel', 'Asia/Beirut': 'Beirut, Lebanon', 'Asia/Amman': 'Amman, Jordan',
  'Europe/Istanbul': 'Istanbul, Türkiye; Ankara, Türkiye', 'Europe/Moscow': 'Moscow, Russia', 'Asia/Riyadh': 'Riyadh, Saudi Arabia; Jeddah, Saudi Arabia', 'Asia/Qatar': 'Doha, Qatar', 'Asia/Kuwait': 'Kuwait City, Kuwait', 'Asia/Baghdad': 'Baghdad, Iraq', 'Africa/Nairobi': 'Nairobi, Kenya', 'Africa/Addis_Ababa': 'Addis Ababa, Ethiopia', 'Asia/Tehran': 'Tehran, Iran', 'Asia/Dubai': 'Dubai, United Arab Emirates; Abu Dhabi, United Arab Emirates', 'Asia/Muscat': 'Muscat, Oman', 'Indian/Mauritius': 'Port Louis, Mauritius', 'Asia/Baku': 'Baku, Azerbaijan', 'Asia/Tbilisi': 'Tbilisi, Georgia', 'Asia/Yerevan': 'Yerevan, Armenia', 'Asia/Kabul': 'Kabul, Afghanistan',
  'Asia/Karachi': 'Karachi, Pakistan; Lahore, Pakistan; Islamabad, Pakistan', 'Asia/Tashkent': 'Tashkent, Uzbekistan', 'Asia/Almaty': 'Almaty, Kazakhstan', 'Indian/Maldives': 'Malé, Maldives', 'Asia/Kolkata': 'Mumbai, India; Delhi, India; Bengaluru, India; Bangalore, India; Hyderabad, India; Chennai, India; Kolkata, India; Pune, India; Ahmedabad, India; Jaipur, India', 'Asia/Colombo': 'Colombo, Sri Lanka', 'Asia/Kathmandu': 'Kathmandu, Nepal', 'Asia/Dhaka': 'Dhaka, Bangladesh', 'Asia/Thimphu': 'Thimphu, Bhutan', 'Asia/Yangon': 'Yangon, Myanmar',
  'Asia/Bangkok': 'Bangkok, Thailand', 'Asia/Ho_Chi_Minh': 'Ho Chi Minh City, Vietnam; Hanoi, Vietnam', 'Asia/Jakarta': 'Jakarta, Indonesia', 'Asia/Singapore': 'Singapore, Singapore', 'Asia/Kuala_Lumpur': 'Kuala Lumpur, Malaysia', 'Asia/Shanghai': 'Shanghai, China; Beijing, China; Shenzhen, China; Guangzhou, China', 'Asia/Hong_Kong': 'Hong Kong, China', 'Asia/Taipei': 'Taipei, Taiwan', 'Asia/Manila': 'Manila, Philippines', 'Asia/Makassar': 'Bali, Indonesia', 'Australia/Perth': 'Perth, Australia',
  'Asia/Tokyo': 'Tokyo, Japan; Osaka, Japan; Kyoto, Japan', 'Asia/Seoul': 'Seoul, South Korea; Busan, South Korea', 'Australia/Adelaide': 'Adelaide, Australia', 'Australia/Darwin': 'Darwin, Australia', 'Australia/Brisbane': 'Brisbane, Australia', 'Australia/Sydney': 'Sydney, Australia; Canberra, Australia', 'Australia/Melbourne': 'Melbourne, Australia', 'Pacific/Guam': 'Guam, Guam', 'Pacific/Auckland': 'Auckland, New Zealand; Wellington, New Zealand', 'Pacific/Fiji': 'Suva, Fiji', 'Pacific/Apia': 'Apia, Samoa',
}

/** Short names: in winter, in summer. Only where people really use them. */
const SHORT: Record<string, [string, string?]> = {
  'Pacific/Honolulu': ['HST'], 'America/Anchorage': ['AKST', 'AKDT'], 'America/Los_Angeles': ['PST', 'PDT'], 'America/Vancouver': ['PST', 'PDT'], 'America/Denver': ['MST', 'MDT'], 'America/Phoenix': ['MST'], 'America/Edmonton': ['MST', 'MDT'], 'America/Chicago': ['CST', 'CDT'], 'America/Winnipeg': ['CST', 'CDT'], 'America/New_York': ['EST', 'EDT'], 'America/Detroit': ['EST', 'EDT'], 'America/Toronto': ['EST', 'EDT'], 'America/Halifax': ['AST', 'ADT'], 'America/St_Johns': ['NST', 'NDT'], 'America/Sao_Paulo': ['BRT'], 'America/Argentina/Buenos_Aires': ['ART'],
  'Europe/London': ['GMT', 'BST'], 'Europe/Dublin': ['GMT', 'IST'], 'Europe/Lisbon': ['WET', 'WEST'], 'Europe/Moscow': ['MSK'], 'Europe/Istanbul': ['TRT'], 'Africa/Lagos': ['WAT'], 'Africa/Johannesburg': ['SAST'], 'Africa/Nairobi': ['EAT'], 'Asia/Dubai': ['GST'], 'Asia/Karachi': ['PKT'], 'Asia/Kolkata': ['IST'], 'Asia/Kathmandu': ['NPT'], 'Asia/Dhaka': ['BDT'], 'Asia/Bangkok': ['ICT'], 'Asia/Jakarta': ['WIB'], 'Asia/Singapore': ['SGT'], 'Asia/Kuala_Lumpur': ['MYT'], 'Asia/Shanghai': ['CST'], 'Asia/Hong_Kong': ['HKT'], 'Asia/Manila': ['PHT'], 'Asia/Tokyo': ['JST'], 'Asia/Seoul': ['KST'],
  'Australia/Perth': ['AWST'], 'Australia/Adelaide': ['ACST', 'ACDT'], 'Australia/Darwin': ['ACST'], 'Australia/Brisbane': ['AEST'], 'Australia/Sydney': ['AEST', 'AEDT'], 'Australia/Melbourne': ['AEST', 'AEDT'], 'Pacific/Auckland': ['NZST', 'NZDT'], UTC: ['UTC'],
  ...Object.fromEntries(['Paris', 'Madrid', 'Berlin', 'Rome', 'Amsterdam', 'Brussels', 'Zurich', 'Vienna', 'Stockholm', 'Oslo', 'Copenhagen', 'Prague', 'Warsaw', 'Budapest', 'Belgrade'].map((c) => [`Europe/${c}`, ['CET', 'CEST']])),
  ...Object.fromEntries(['Athens', 'Helsinki', 'Kyiv', 'Bucharest', 'Sofia'].map((c) => [`Europe/${c}`, ['EET', 'EEST']])),
}

// Browsers disagree on some names. These are the ones used here.
const RENAMED: Record<string, string> = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'Etc/UTC': 'UTC', 'Etc/GMT': 'UTC', GMT: 'UTC' }
const tidy = (zone: string) => RENAMED[zone] ?? zone
const make = (city: string, country: string, zone: string): Place => ({ id: `${zone}#${city}`, city, country, zone })

const UTC = make('UTC', 'Universal time', 'UTC')
export const PLACES: Place[] = [UTC, ...Object.entries(LIST).flatMap(([zone, cities]) => cities.split('; ').map((c) => { const at = c.lastIndexOf(', '); return make(c.slice(0, at), c.slice(at + 2), zone) }))]

let every: Place[] | null = null
/** The cities above, then every other zone the browser knows. */
export function allPlaces(): Place[] {
  if (every) return every
  const have = new Set(PLACES.map((p) => p.zone))
  return (every = [...PLACES, ...zones().map(tidy).filter((z) => !have.has(z)).map((z) => make(z.split('/').at(-1)!.replaceAll('_', ' '), z.split('/')[0], z))])
}

export function placeOfZone(name: string): Place {
  const zone = tidy(name)
  return allPlaces().find((p) => p.zone === zone) ?? make(zone.split('/').at(-1)!.replaceAll('_', ' '), zone.split('/')[0], zone)
}
export const localPlace = () => placeOfZone(localZone())
/** Reads a saved place. Anything the browser can't use is left out. */
export function placeById(id: unknown): Place | null {
  return typeof id === 'string' ? allPlaces().find((p) => p.id === id) ?? null : null
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '').toLowerCase().trim()

// In summer people still write PST, and mean the time in Los Angeles
const MEANS: Record<string, string> = { PST: 'America/Los_Angeles', PT: 'America/Los_Angeles', MST: 'America/Denver', MT: 'America/Denver', CST: 'America/Chicago', CT: 'America/Chicago', EST: 'America/New_York', ET: 'America/New_York', IST: 'Asia/Kolkata', BST: 'Europe/London', GMT: 'UTC', UTC: 'UTC', Z: 'UTC', CET: 'Europe/Paris', CEST: 'Europe/Paris', EET: 'Europe/Athens', EEST: 'Europe/Athens', AEST: 'Australia/Sydney', AEDT: 'Australia/Sydney', ACST: 'Australia/Adelaide' }
export function zoneOfShort(name: string): string | null {
  const s = name.trim().toUpperCase()
  return MEANS[s] ?? Object.entries(SHORT).find(([, names]) => names.includes(s))?.[0] ?? null
}
const shortsOf = (zone: string) => [...(SHORT[zone] ?? []).filter((x) => x !== undefined), ...Object.keys(MEANS).filter((k) => MEANS[k] === zone)]

/** Best matches first: the short name, then the start of a city, then anywhere. */
export function searchPlaces(query: string, most = 8): Place[] {
  const q = plain(query)
  if (!q) return []
  const score = (p: Place) => {
    const city = plain(p.city), country = plain(p.country)
    if (q.length <= 5 && MEANS[q.toUpperCase()] === p.zone) return 0
    if (city === q || country === q) return 0
    if (shortsOf(p.zone).some((s) => s.toLowerCase() === q)) return 1
    if (city.startsWith(q)) return 2
    if (country.startsWith(q)) return 3
    if (`${city} ${country} ${plain(p.zone.replaceAll('_', ' '))}`.includes(q)) return 4
    return 9
  }
  return allPlaces().map((p, i) => ({ p, i, s: score(p) })).filter((x) => x.s < 9).sort((a, b) => a.s - b.s || a.i - b.i).slice(0, most).map((x) => x.p)
}
/** One place for exact words: a city, a country or a short name. */
export function findPlace(words: string): Place | null {
  const q = plain(words).replace(/\s+time$/, ''), zone = zoneOfShort(q)
  if (zone) return placeOfZone(zone)
  return allPlaces().find((p) => plain(p.city) === q) ?? allPlaces().find((p) => plain(p.country) === q) ?? null
}

// ---------------------------------------------------------------- time in a zone

/** Minutes ahead of UTC. */
export function offsetAt(ms: number, zone: string): number {
  const f = fields(ms, zone), wall = new Date(0)
  wall.setUTCFullYear(f.y, f.mo - 1, f.d); wall.setUTCHours(f.h, f.mi, f.s)
  return Math.round((wall.getTime() - Math.floor(ms / 1000) * 1000) / 60000)
}
export function offsetText(minutes: number): string {
  const a = Math.abs(minutes)
  return minutes === 0 ? 'UTC' : `UTC${minutes < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`
}
/** PST or PDT, or UTC+4 where there's no name people use. */
export function shortName(ms: number, zone: string): string {
  const names = SHORT[zone], off = offsetAt(ms, zone)
  if (!names) return offsetText(off)
  const year = fields(ms, zone).y
  const winter = Math.min(offsetAt(Date.UTC(year, 0, 1), zone), offsetAt(Date.UTC(year, 6, 1), zone))
  return off > winter ? names[1] ?? offsetText(off) : names[0]
}

export interface Wall { y: number; mo: number; d: number; h: number; mi: number }
export interface Found { ms: number; /** skipped: the clocks went forward over it. twice: they went back over it */ kind: 'once' | 'skipped' | 'twice' }
/** When a clock in a zone shows this. */
export function wallToMs(w: Wall, zone: string): Found {
  const t = new Date(0); t.setUTCFullYear(w.y, w.mo - 1, w.d); t.setUTCHours(w.h, w.mi)
  const as = t.getTime(), offsets = [...new Set([offsetAt(as - 86400000, zone), offsetAt(as + 86400000, zone)])]
  const fits = offsets.map((o) => as - o * 60000).filter((ms, i) => offsetAt(ms, zone) === offsets[i]).sort((a, b) => a - b)
  if (!fits.length) return { ms: as - offsets[0] * 60000, kind: 'skipped' }
  return { ms: fits[0], kind: fits.length > 1 ? 'twice' : 'once' }
}
/** Days between the dates two places have at one moment: 1 is the next day. */
export function dayShift(ms: number, zone: string, from: string): number {
  const day = (z: string) => { const f = fields(ms, z); return Date.UTC(f.y, f.mo - 1, f.d) / 86400000 }
  return Math.round(day(zone) - day(from))
}
export const shiftText = (n: number) => (n === 0 ? '' : n === 1 ? 'next day' : n === -1 ? 'previous day' : `${Math.abs(n)} days ${n > 0 ? 'later' : 'earlier'}`)
/** "5 h 30 min ahead" */
export function aheadText(ms: number, zone: string, from: string): string {
  const d = offsetAt(ms, zone) - offsetAt(ms, from), a = Math.abs(d)
  return d === 0 ? 'Same time' : `${[a >= 60 && `${Math.floor(a / 60)} h`, a % 60 && `${a % 60} min`].filter(Boolean).join(' ')} ${d > 0 ? 'ahead' : 'behind'}`
}
export const clock = (ms: number, zone: string, twelve: boolean, seconds = false) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: twelve ? 'numeric' : '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hourCycle: twelve ? 'h12' : 'h23' }).format(ms)
export const dayIn = (ms: number, zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' }).format(ms)

export interface Phrase { date?: string; h: number; mi: number; from: Place; to: Place | null }
/** "3pm IST to PST", "2026-12-24 15:00 London in Tokyo" */
export function readPhrase(text: string): Phrase | null {
  const m = /^(?:(\d{4}-\d\d-\d\d)[ T]+)?(\d{1,2})(?:[:.](\d\d))?\s*(am|pm|a\.m\.|p\.m\.)?\s+(?:in\s+)?(.+?)(?:\s+(?:to|in|as|→|->|=)\s+(.+?))?\??$/i.exec(text.trim())
  if (!m) return null
  const [, date, hour, min = '00', half, fromText, toText] = m
  if (!half && m[3] === undefined) return null
  let h = Number(hour)
  if (half) { if (h < 1 || h > 12) return null; h = (h % 12) + (/^p/i.test(half) ? 12 : 0) }
  if (h > 23 || Number(min) > 59 || (date && Number.isNaN(Date.parse(date)))) return null
  const from = findPlace(fromText), to = toText ? findPlace(toText) : null
  return from && (!toText || to) ? { date, h, mi: Number(min), from, to } : null
}
