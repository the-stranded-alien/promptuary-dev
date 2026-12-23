import { applyPatch } from 'diff'
import { describe, expect, it } from 'vitest'
import { contrast, formats, fromOklch, readColour, shades, toHex, toOklch } from '@/lib/colour'
import { compare, fold, patch } from '@/lib/compare'
import { detect, encodingOf, formatOf } from '@/lib/detect'
import { attempt } from '@/lib/problem'
import { groupNames, runRegex } from '@/lib/regex'

describe('comparing', () => {
  it('pairs changed lines and marks the words', () => {
    const c = compare('a\nthe red fox\nc\nd', 'a\nthe blue fox\nc\nd\ne')!
    expect([c.changed, c.added, c.deleted]).toEqual([1, 1, 0])
    expect(c.rows[1].left!.parts!.filter((p) => p.changed).map((p) => p.text)).toEqual(['red'])
    expect(c.rows[1].right!.parts!.map((p) => p.text).join('')).toBe('the blue fox')
    expect(c.rows.at(-1)).toMatchObject({ kind: 'added', right: { line: 5, text: 'e' } })
  })
  it('both sides can be rebuilt from the rows', () => {
    const a = 'x\ny\nz\n\nq', b = 'y\nzz\n\nq\nr\nx', c = compare(a, b)!
    expect(c.rows.filter((r) => r.left).map((r) => r.left!.text).join('\n')).toBe(a)
    expect(c.rows.filter((r) => r.right).map((r) => r.right!.text).join('\n')).toBe(b)
  })
  it('can ignore spaces and capitals, and always ignores Windows line ends', () => {
    expect(compare('A  b\r\nc', 'a b\nc', { ignoreSpace: true, ignoreCase: true })).toMatchObject({ changed: 0, added: 0, deleted: 0 })
    expect(compare('A b', 'a b')!.changed).toBe(1)
  })
  it('folds long runs without changes', () => {
    const a = Array.from({ length: 50 }, (_, i) => `line ${i}`), b = [...a]; b[25] = 'new'
    const blocks = fold(compare(a.join('\n'), b.join('\n'))!.rows)
    expect(blocks.map((x) => [x.folded, x.rows.length])).toEqual([[true, 22], [false, 7], [true, 21]])
  })
  it('makes a patch that works', () => { const a = 'a\nb\nc\n', b = 'a\nB\nc\nd\n'; expect(applyPatch(a, patch(a, b)!)).toBe(b) })
})

describe('regular expressions', () => {
  const run = (pattern: string, flags: string, text: string, replace: string | null = null) => runRegex({ pattern, flags, text, replace })
  it('finds matches and their groups by name or number', () => {
    const r = run('(?<user>\\w+)@(\\w+)\\.(x)?', 'g', 'a@b. c@d.x')
    expect(r.matches.map((m) => m.text)).toEqual(['a@b.', 'c@d.x'])
    expect(r.matches[0].groups).toEqual([{ name: 'user', text: 'a' }, { name: '2', text: 'b' }, { name: '3', text: undefined }])
  })
  it('names groups past classes, escapes and lookarounds', () => expect(groupNames('[(](a)\\((?:b)(?<=c)(?<!d)(?<n>e)(?=f)((g))')).toEqual([null, 'n', null, null]))
  it('handles empty matches, no g, and replacing', () => {
    expect(run('x*', 'g', 'ab').matches).toHaveLength(3)
    expect(run('a', '', 'aa').matches).toHaveLength(1)
    expect(run('(\\w)(\\w)', 'g', 'abcd', '$2$1').replaced).toBe('badc')
  })
  it('explains a broken pattern', () => expect(run('(a', 'g', '').error).toMatch(/^Unterminated group\.$/))
  it('stops listing after a thousand', () => expect(run('a', 'g', 'a'.repeat(1500))).toMatchObject({ more: true, matches: { length: 1000 } }))
})

describe('colours', () => {
  it('every way of writing teal', () => {
    for (const t of ['#21A98D', '21a98d', 'rgb(33, 169, 141)', 'rgb(33 169 141 / 100%)', '#21a98dff']) expect([t, toHex(readColour(t))]).toEqual([t, '#21A98D'])
    expect(toHex(readColour('#f00'))).toBe('#FF0000')
    expect(toHex(readColour('RebeccaPurple'))).toBe('#663399')
    expect(toHex(readColour('hsl(120deg 100% 25%)'))).toBe('#008000')
    expect(toHex(readColour('rgba(0,0,0,.5)'))).toBe('#00000080')
  })
  it('all formats lead back to the same colour', () => {
    for (const hex of ['#21A98D', '#581CF9', '#FEAA02', '#000000', '#FFFFFF', '#808080', '#FF0000', '#01020340']) for (const f of formats(readColour(hex))) expect([f.name, toHex(readColour(f.value))]).toEqual([f.name, hex])
  })
  it('OKLCH agrees with the published values for red', () => { const [L, C, H] = toOklch(readColour('red')); expect(L).toBeCloseTo(0.628, 3); expect(C).toBeCloseTo(0.2577, 3); expect(H).toBeCloseTo(29.23, 1) })
  it('brings colours screens can’t show back inside, and says so', () => {
    expect(readColour('oklch(0.7 0.4 150)').note).toBeTruthy()
    expect(fromOklch(0.7, 0.4, 150)).toMatchObject({ reduced: true })
  })
  it('contrast, as in WCAG', () => {
    const c = (a: string, b: string) => contrast(readColour(a), readColour(b))
    expect(c('black', 'white')).toBe(21)
    expect(c('#777', '#fff')).toBeCloseTo(4.48, 2)
    expect(c('#0000', '#fff')).toBe(1)
  })
  it('shades go from light to dark', () => { const l = shades(readColour('#21A98D')).map((s) => toOklch(readColour(s.hex))[0]); expect([...l].sort((a, b) => b - a)).toEqual(l) })
  it('explains what isn’t a colour', () => { for (const t of ['', 'constructor', '#12345', 'rgb(1,2)', 'rgb(a b c)']) expect([t, attempt(() => readColour(t)).ok]).toEqual([t, false]) })
})

describe('knowing what was pasted', () => {
  it.each([
    ['eyJhbGciOiJIUzI1NiJ9.eyJhIjoxfQ.c2ln', 'jwt-decoder'], ['{"a":1}', 'json-formatter'], ['{"a":1,}', 'json-formatter'], ['1766448000', 'unix-timestamp'], ['2026-12-23', 'unix-timestamp'],
    ['017F22E2-79B0-7CC3-98C4-DC0C0C07398F', 'uuid-generator'], ['#21A98D', 'colour-converter'], ['teal', 'colour-converter'], ['0 9 * * 1-5', 'cron-expression'],
    ['a: 1\nb:\n  - 2', 'convert-json-yaml-csv'], ['a,b\n1,2', 'convert-json-yaml-csv'], ['https%3A%2F%2Fx.y', 'encode-decode'], ['aGVsbG8gd29ybGQ=', 'encode-decode'], ['just some words', 'text-tools'],
    ['3pm IST to PST', 'time-zone-converter'], ['select a from b where c = 1', 'sql-formatter'], ['CREATE TABLE a (id int);', 'schema-diagram'], ['<a><b/></a>', 'xml-formatter'], ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'svg-cleaner'], ['<!doctype html><p>x', 'code-formatter'],
    ["curl -X POST https://x.dev -d '{}'", 'curl-to-code'], ['https://pydantic.dev/docs/', 'url-parser'], ['10.0.0.0/8', 'ip-subnet'], ['2001:db8::1', 'ip-subnet'], ['-rwxr-xr-x', 'chmod'], ['0xff', 'number-base'], ['| a | b |\n|---|---|\n| 1 | 2 |', 'markdown-table'],
    ['flowchart LR\n a --> b', 'mermaid-diagram'], ['$2b$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ01234', 'password-hash'], ['-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----', 'certificate'], ['data:image/png;base64,iVBORw0KGgo=', 'image-base64'], ['{"a":1}\n{"a":2}', 'json-graph'],
  ])('%s', (text, tool) => expect(detect(text)[0].tool).toBe(tool))
  it('sets the tool up for it', () => {
    expect(formatOf(' [1]')).toBe('json'); expect(formatOf('a: 1\nb: 2')).toBe('yaml'); expect(formatOf('a,b\n1,2')).toBe('csv')
    expect(encodingOf('a%20b')).toBe('url'); expect(encodingOf('aGVsbG8gd29ybGQ=')).toBe('base64'); expect(encodingOf('hello')).toBeNull()
  })
})
