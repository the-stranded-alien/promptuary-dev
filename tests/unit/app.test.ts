import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import aliases from '@/lib/aliases.json'
import { deleteSaved, makeBackup, readBackup, restore, SAVED } from '@/lib/backup'
import { detect, encodingOf, formatOf } from '@/lib/detect'
import { TOOLS } from '@/lib/tools'
import { APP_VERSION, RELEASES } from '@/version'

const read = (k: string) => JSON.parse(localStorage.getItem(`dev-${k}`) ?? 'null')
const save = (k: string, v: unknown) => localStorage.setItem(`dev-${k}`, JSON.stringify(v))

describe('the app', () => {
  it('has one version everywhere, with at most four notes', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(pkg.version).toMatch(new RegExp(`^${APP_VERSION.replace('.', '\\.')}\\.`))
    expect(RELEASES[0].version).toBe(APP_VERSION)
    for (const r of RELEASES) expect(r.notes.length).toBeLessThanOrEqual(4)
    expect(readFileSync('CHANGELOG.md', 'utf8')).toContain(`## ${APP_VERSION} `)
  })
  it('has a page for every tool and every other address', () => {
    for (const t of TOOLS) expect(existsSync(`src/pages/tools/${t.id}.tsx`), t.id).toBe(true)
    for (const [from, to] of Object.entries(aliases)) { expect(TOOLS.some((t) => t.id === to), from).toBe(true); expect(TOOLS.some((t) => t.id === from), from).toBe(false) }
  })
  it('backs up every setting the code saves', () => {
    const code = [...TOOLS.map((t) => `src/pages/tools/${t.id}.tsx`), 'src/components/kit.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n')
    const keys = [...code.matchAll(/(?:useSaved(?:<\w+>)?|write)\('([\w-]+)'/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(10)
    for (const k of keys) expect(SAVED, k).toHaveProperty(k)
  })
})

describe('guessing what was pasted', () => {
  it.each([
    ['{"a":1}', 'json-formatter'], ['{"a":1,}', 'json-formatter'], ['a: 1\nb: 2', 'convert-json-yaml-csv'], ['a,b\n1,2', 'convert-json-yaml-csv'],
    ['1766448000', 'unix-timestamp'], ['2026-12-23 09:30', 'unix-timestamp'], ['0 9 * * 1-5', 'cron-expression'], ['#0B7560', 'colour-converter'], ['teal', 'colour-converter'],
    ['919108f7-52d1-4320-9bac-f847db4148a8', 'uuid-generator'], ['a%20b%26c', 'encode-decode'], ['Q2Fmw6kgb2xk', 'encode-decode'], ['Hello there', 'compare-text'],
  ])('%s', (text, tool) => { expect(detect(text)[0].tool).toBe(tool) })
  it('knows formats and encodings', () => {
    expect([formatOf('[1]'), formatOf('a: 1\nb: 2'), formatOf('a,b\n1,2')]).toEqual(['json', 'yaml', 'csv'])
    expect([encodingOf('a%20b'), encodingOf('a &amp; b'), encodingOf('hello there')]).toEqual(['url', 'html', null])
  })
})

describe('backup', () => {
  beforeEach(() => localStorage.clear())
  it('goes there and back', async () => {
    save('json-indent', '4'); save('favourites', ['jwt-decoder']); save('uuid-count', 12)
    const text = await makeBackup().blob.text()
    localStorage.clear(); save('favourites', ['regex-tester'])
    const undo = restore(readBackup(text).data)
    expect([read('json-indent'), read('uuid-count'), read('favourites')]).toEqual(['4', 12, ['regex-tester', 'jwt-decoder']])
    undo()
    expect([read('json-indent'), read('favourites')]).toEqual([null, ['regex-tester']])
  })
  it('refuses other files, and ignores what doesn’t belong', () => {
    expect(() => readBackup('hello')).toThrow('isn’t a backup')
    expect(() => readBackup('{"app":"promptuary-pdf","version":1,"data":{}}')).toThrow('another app')
    expect(() => readBackup('{"app":"promptuary-dev","version":2,"data":{}}')).toThrow('newer version')
    expect(readBackup('{"app":"promptuary-dev","version":1,"data":{"json-sort":true,"json-indent":7,"other":1}}').data).toEqual({ 'json-sort': true })
  })
  it('deletes settings but keeps the theme, and can undo', () => {
    save('theme', 'dark'); save('json-sort', true)
    const undo = deleteSaved()
    expect([read('theme'), read('json-sort')]).toEqual(['dark', null])
    undo()
    expect(read('json-sort')).toBe(true)
  })
})
