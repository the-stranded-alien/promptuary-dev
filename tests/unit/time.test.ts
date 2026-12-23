import { describe, expect, it } from 'vitest'
import { describeCron, nextRuns, readCron } from '@/lib/cron'
import { attempt } from '@/lib/problem'
import { isoIn, readTime, relative, week } from '@/lib/time'

// The tests run in Europe/London (vitest.config), which has summer time.
const iso = (t: string, u?: Parameters<typeof readTime>[1]) => new Date(readTime(t, u).ms).toISOString()

describe('timestamps', () => {
  it('finds the unit from the size', () => {
    for (const t of ['1766448000', '1766448000000', '1766448000000000', '1766448000000000000']) expect(iso(t)).toBe('2025-12-23T00:00:00.000Z')
    expect(iso('0')).toBe('1970-01-01T00:00:00.000Z')
    expect(iso('-1')).toBe('1969-12-31T23:59:59.000Z')
    expect(iso('1766448000.25')).toBe('2025-12-23T00:00:00.250Z')
    expect(iso('5', 'ms')).toBe('1970-01-01T00:00:00.005Z')
  })
  it('reads dates, in the person’s zone unless they name one', () => {
    expect(iso('2026-07-01')).toBe('2026-06-30T23:00:00.000Z')
    expect(iso('2026-07-01 09:30')).toBe('2026-07-01T08:30:00.000Z')
    expect(iso('2026-07-01T09:30:00.5+0530')).toBe('2026-07-01T04:00:00.500Z')
    expect(iso('Wed, 23 Dec 2026 09:30:00 GMT')).toBe('2026-12-23T09:30:00.000Z')
  })
  it('refuses dates that don’t exist', () => { for (const t of ['2026-02-30', '2026-13-01', '2026-01-01 25:00', 'soon', '99999999999999999999999']) expect([t, attempt(() => readTime(t)).ok]).toEqual([t, false]) })
  it('writes the offset of a zone on that day', () => {
    const ms = Date.parse('2026-07-01T12:00:00Z')
    expect(isoIn(ms, 'Asia/Kolkata')).toBe('2026-07-01T17:30:00+05:30')
    expect(isoIn(ms, 'America/New_York')).toBe('2026-07-01T08:00:00-04:00')
    expect(isoIn(Date.parse('2026-01-01T12:00:00Z'), 'America/New_York')).toBe('2026-01-01T07:00:00-05:00')
    expect(isoIn(ms, 'UTC')).toBe('2026-07-01T12:00:00Z')
    expect(Date.parse(isoIn(-1500, 'Asia/Kolkata'))).toBe(-1500)
  })
  it('week numbers at the edges of a year', () => {
    expect(week(Date.parse('2027-01-01T12:00Z'), 'UTC')).toBe('2026-W53')
    expect(week(Date.parse('2024-12-30T12:00Z'), 'UTC')).toBe('2025-W01')
  })
  it('says how long ago', () => {
    expect(relative(0, 86_400_000)).toBe('1 day ago')
    expect(relative(46 * 3_600_000, 0)).toBe('in 2 days')
    expect(relative(7_200_000, 0)).toBe('in 2 hours')
  })
})

const say = (t: string) => describeCron(readCron(t))
const next = (t: string, from: string, n = 3, utc = true) => nextRuns(readCron(t), new Date(from), n, utc).map((d) => d.toISOString().slice(0, 16))

describe('cron in words', () => {
  it.each([
    ['* * * * *', 'Every minute.'],
    ['*/5 * * * *', 'Every 5 minutes.'],
    ['*/7 * * * *', 'Every 7 minutes, starting again at each full hour, every day.'],
    ['0 9 * * 1-5', 'At 09:00, on Monday to Friday.'],
    ['30 8,17 * * *', 'At 08:30 and 17:30, every day.'],
    ['0 * * * *', 'At minute 0 of every hour.'],
    ['*/10 9-17 * * mon-fri', 'Every 10 minutes, from 09:00 to 17:59, on Monday to Friday.'],
    ['0 */6 * * *', 'At 00:00, 06:00, 12:00 and 18:00, every day.'],
    ['0 */2 * * *', 'At minute 0, every 2 hours, every day.'],
    ['0 0 1 */3 *', 'At 00:00, on day 1 of the month, in January, April, July and October.'],
    ['0 0 1,15 * 1', 'At 00:00, on days 1 and 15 of the month, and also on Monday.'],
    ['0 0 * * 6,0', 'At 00:00, on Saturday and Sunday.'],
    ['0 0 * * 5-7', 'At 00:00, on Friday to Sunday.'],
    ['@daily', 'At 00:00, every day.'],
  ])('%s', (expr, words) => expect(say(expr)).toBe(words))
  it.each([
    ['0 0 * *', /has 4/], ['0 0 0 * * *', /6 fields/], ['60 * * * *', /from 0 to 59/], ['* * * 13 *', /1 to 12/], ['* * 0 * *', /1 to 31/],
    ['*/0 * * * *', /step/], ['0 0 L * *', /Quartz/], ['5-1 * * * *', /backwards/], ['a * * * *', /isn’t a minute/], ['@reboot', /starts/], ['0 0 * * ,', /isn’t a day/],
  ])('explains %s', (expr, why) => expect(attempt(() => readCron(expr))).toMatchObject({ ok: false, problem: { message: expect.stringMatching(why) } }))
})

describe('cron times', () => {
  it('the next runs, not the one happening now', () => expect(next('*/15 * * * *', '2026-12-23T10:15:00Z')).toEqual(['2026-12-23T10:30', '2026-12-23T10:45', '2026-12-23T11:00']))
  it('either day is enough when both are set', () => expect(next('0 0 1 * 1', '2026-12-23T00:00:00Z', 3)).toEqual(['2026-12-28T00:00', '2027-01-01T00:00', '2027-01-04T00:00']))
  it('both are needed when one starts with *', () => expect(next('0 0 */2 * 1', '2026-12-23T00:00:00Z', 2)).toEqual(['2027-01-11T00:00', '2027-01-25T00:00']))
  it('29 February, and a day that never comes', () => {
    expect(next('0 0 29 2 *', '2096-03-01T00:00:00Z', 1)).toEqual(['2104-02-29T00:00'])
    expect(next('0 0 30 2 *', '2026-01-01T00:00:00Z')).toEqual([])
  })
  it('skips an hour that doesn’t exist when clocks go forward', () => expect(next('30 1 * * *', '2026-03-28T00:00:00Z', 2, false)).toEqual(['2026-03-28T01:30', '2026-03-30T00:30']))
})
