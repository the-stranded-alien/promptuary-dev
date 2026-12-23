import { describe, expect, it } from 'vitest'
import { fromData, readJson, toData, writeJson } from '@/lib/json'
import { attempt } from '@/lib/problem'

const format = (t: string, o = {}) => writeJson(readJson(t).root, o)
const mistake = (t: string, o = {}) => { const r = attempt(() => readJson(t, o)); return r.ok ? null : { say: r.problem.message, line: r.problem.line, column: r.problem.column } }

describe('formatting keeps every value as written', () => {
  it('long numbers, 1.0, exponents and escapes', () => {
    const t = '{"id":12345678901234567890,"price":1.0,"tiny":1e-400,"s":"\\u00e9\\/","minus":-0}'
    expect(format(t, { indent: 0 })).toBe(t)
  })
  it('the order of names that look like numbers, and repeated names', () => {
    const t = '{"b":1,"1":2,"b":3,"__proto__":4}'
    expect(format(t, { indent: 0 })).toBe(t)
    expect(readJson(t).repeated).toEqual(['b'])
  })
  it('agrees with JSON.stringify', () => {
    const v = { a: [1, 2, { b: [] }], c: {}, d: 'x"y\n😀', e: null, f: [true, false], g: -1.5e-7 }
    for (const indent of [0, 2, 4, '\t'] as const) expect(format(JSON.stringify(v), { indent })).toBe(JSON.stringify(v, null, indent))
  })
  it('sorts names at every level, not lists', () => {
    expect(format('{"b":[2,1],"a":{"d":1,"c":2}}', { indent: 0, sort: true })).toBe('{"a":{"c":2,"d":1},"b":[2,1]}')
  })
})

describe('mistakes say what to do, and where', () => {
  it.each([
    ['{"a": 1,}', /comma after the last/, 1, 8],
    ['{\n  "a": 1\n  "b": 2\n}', /comma or } is missing/, 3, 3],
    ["{'a': 1}", /double quotes/, 1, 2],
    ['{a: 1}', /write "a"/, 1, 2],
    ['[True]', /Write true/, 1, 2],
    ['{"a": 1 // x\n}', /comments/, 1, 9],
    ['[01]', /start with 0/, 1, 2],
    ['["a\nb"]', /end of a line/, 1, 2],
    ['["\\x"]', /backslash/, 1, 3],
    ['[1, 2', /ends too early/, 1, 6],
    ['{} {}', /complete before/, 1, 4],
    ['"abc', /never closed/, 1, 1],
    ['', /nothing here/, 1, 1],
    ['[1.]', /isn’t a number/, 1, 2],
  ])('%j', (text, say, line, column) => {
    const m = mistake(text)
    expect(m?.say).toMatch(say)
    expect([m?.line, m?.column]).toEqual([line, column])
  })
  it('accepts exactly what JSON.parse accepts', () => {
    for (const t of ['1', '-0.5', '"a"', ' [ ] ', '{"a":{}}', '1e5', '1E+5', '+1', '.5', '1.', '-', '00', '-01', 'nul', 'truee', '[1 2]', '[,1]', '{"a"}', '{"a":}', '{,}', '"\\u12g4"', '"\t"', '[1]]', '\u00a01', '"\u2028"', '0x10', '1_000', '1e', '[-]', 'NaN', '{"a":1,,}']) {
      const parse = attempt(() => JSON.parse(t)).ok
      expect([t, mistake(t) === null]).toEqual([t, parse])
    }
  })
  it('stops at very deep nesting instead of crashing', () => expect(mistake('['.repeat(200_000))?.say).toMatch(/1000 levels/))
  it('reads comments and trailing commas when asked', () => {
    const { root } = readJson('// top\n{"a": [1, 2,], /* b */ "u": "http://x",}', { lenient: true })
    expect(writeJson(root, { indent: 0 })).toBe('{"a":[1,2],"u":"http://x"}')
  })
})

describe('values for converting', () => {
  it('keeps big whole numbers, and reports rounding', () => {
    const rounded: string[] = []
    const d = toData(readJson('[9007199254740993, 0.12345678901234567891, 1.5]').root, (r) => rounded.push(r))
    expect(d).toEqual([9007199254740993n, 0.12345678901234568, 1.5])
    expect(rounded).toEqual(['0.12345678901234567891'])
    expect(writeJson(fromData(d), { indent: 0 })).toBe('[9007199254740993,0.12345678901234568,1.5]')
  })
})
