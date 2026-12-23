import { describe, expect, it } from 'vitest'
import { between, dayFacts, move } from '@/lib/dates'
import { aheadText, allPlaces, dayShift, findPlace, offsetAt, placeById, placeOfZone, PLACES, readPhrase, searchPlaces, shortName, wallToMs } from '@/lib/places'

const NY = 'America/New_York', none = { years: 0, months: 0, weeks: 0, days: 0, workdays: 0 }
describe('places', () => {
  it('has only zones the browser knows, each once', () => {
    for (const p of PLACES) expect(() => offsetAt(0, p.zone), p.id).not.toThrow()
    expect(new Set(allPlaces().map((p) => p.id)).size).toBe(allPlaces().length)
    for (const p of PLACES) expect(placeById(p.id)).toEqual(p)
  })
  it('finds cities, countries and short names, with and without accents', () => {
    expect(searchPlaces('sao pau')[0].city).toBe('São Paulo')
    expect(searchPlaces('india')[0].zone).toBe('Asia/Kolkata')
    expect(searchPlaces('PST')[0].zone).toBe('America/Los_Angeles')
    expect(searchPlaces('tok')[0].city).toBe('Tokyo')
    expect([findPlace('IST')?.zone, findPlace('jst')?.zone, findPlace('Japan')?.zone, findPlace('utc')?.zone, findPlace('nowhere')]).toEqual(['Asia/Kolkata', 'Asia/Tokyo', 'Asia/Tokyo', 'UTC', null])
    expect(placeOfZone('Asia/Calcutta').zone).toBe('Asia/Kolkata')
  })
  it('turns a clock into a moment, also when the clocks change', () => {
    expect(wallToMs({ y: 2026, mo: 12, d: 23, h: 15, mi: 0 }, 'Asia/Kolkata')).toEqual({ ms: Date.UTC(2026, 11, 23, 9, 30), kind: 'once' })
    expect(wallToMs({ y: 2026, mo: 3, d: 8, h: 2, mi: 30 }, NY)).toEqual({ ms: Date.UTC(2026, 2, 8, 7, 30), kind: 'skipped' })
    expect(wallToMs({ y: 2026, mo: 11, d: 1, h: 1, mi: 30 }, NY)).toEqual({ ms: Date.UTC(2026, 10, 1, 5, 30), kind: 'twice' })
    expect(wallToMs({ y: 2026, mo: 3, d: 8, h: 3, mi: 0 }, NY)).toEqual({ ms: Date.UTC(2026, 2, 8, 7), kind: 'once' })
  })
  it('names zones and compares them', () => {
    const winter = Date.UTC(2026, 0, 15, 20), summer = Date.UTC(2026, 6, 15, 20)
    expect([shortName(winter, NY), shortName(summer, NY), shortName(summer, 'Europe/London'), shortName(winter, 'Australia/Sydney'), shortName(winter, 'Asia/Kabul')]).toEqual(['EST', 'EDT', 'BST', 'AEDT', 'UTC+4:30'])
    expect(aheadText(winter, 'Asia/Kolkata', NY)).toBe('10 h 30 min ahead')
    expect([dayShift(winter, 'Asia/Tokyo', NY), dayShift(winter, NY, 'Asia/Tokyo')]).toEqual([1, -1])
  })
  it('reads what people write', () => {
    expect(readPhrase('3pm IST to PST')).toMatchObject({ h: 15, mi: 0, from: { zone: 'Asia/Kolkata' }, to: { zone: 'America/Los_Angeles' } })
    expect(readPhrase('2026-12-24 09:15 London in Tokyo')).toMatchObject({ date: '2026-12-24', h: 9, mi: 15, to: { city: 'Tokyo' } })
    expect(readPhrase('12am new york')).toMatchObject({ h: 0, to: null })
    for (const t of ['3 apples', '15 IST', '25:00 IST', '13pm IST', '3pm Atlantis', 'hello']) expect(readPhrase(t), t).toBeNull()
  })
})
describe('dates', () => {
  it('counts days, working days and months', () => {
    expect(between('2026-12-23', '2027-01-01')).toMatchObject({ days: 9, workdays: 7, months: 0, rest: 9, backwards: false })
    expect(between('2026-12-23', '2027-01-01', { both: true })).toMatchObject({ days: 10, workdays: 8 })
    expect(between('2024-02-29', '2025-03-01')).toMatchObject({ years: 1, months: 0, rest: 1 })
    expect(between('2026-01-10', '2026-01-01').backwards).toBe(true)
    // Against counting one by one
    for (const [a, b] of [['2026-01-01', '2026-03-17'], ['2025-06-07', '2026-06-06']]) { let n = 0; for (let t = Date.parse(a); t < Date.parse(b); t += 86400000) if (new Date(t).getUTCDay() % 6) n++; expect(between(a, b).workdays).toBe(n) }
  })
  it('moves dates', () => {
    expect(move('2026-01-31', { ...none, months: 1 }, 1)).toBe('2026-02-28')
    expect(move('2024-03-31', { ...none, months: 1 }, -1)).toBe('2024-02-29')
    expect(move('2026-12-23', { ...none, workdays: 3 }, 1)).toBe('2026-12-28')
    expect(move('2026-12-28', { ...none, workdays: 3 }, -1)).toBe('2026-12-23')
    expect(() => move('2026-02-30', none, 1)).toThrow('Choose a date')
  })
  it('knows the week and the quarter', () => { expect(dayFacts('2027-01-01')).toEqual({ week: '2026-W53', dayOfYear: 1, left: 364, quarter: 1 }) })
})
