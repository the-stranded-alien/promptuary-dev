/** Two JSON trees laid over each other: everything from both, with a mark on what changed. */
import { writeJson, type JsonNode } from '../json'
import { isBox, sizeOf, type Mark, type Source } from './model'

export interface Totals { added: number; deleted: number; changed: number }
const same = (a: JsonNode, b: JsonNode): boolean => {
  if (a.type !== b.type) return false
  if (a.type === 'object' && b.type === 'object') { if (a.entries.length !== b.entries.length) return false; const m = new Map(b.entries.map((e) => [e.key, e.value])); return a.entries.every((e) => m.has(e.key) && same(e.value, m.get(e.key)!)) }
  if (a.type === 'array' && b.type === 'array') return a.items.length === b.items.length && a.items.every((x, i) => same(x, b.items[i]))
  const x = (a as { raw: string }).raw, y = (b as { raw: string }).raw
  // 1.0 and 1 are the same number, and "\u0041" is "A"
  return x === y || (a.type === 'number' && !/\d{16}/.test(x + y) && Number(x) === Number(y)) || (a.type === 'string' && JSON.parse(x) === JSON.parse(y))
}
const paint = (n: JsonNode, mark: Mark): Source => (n.type === 'object' ? { ...n, mark, entries: n.entries.map((e) => ({ ...e, value: paint(e.value, mark) })) } : n.type === 'array' ? { ...n, mark, items: n.items.map((x) => paint(x, mark)) } : { ...n, mark })

/** What an item in a list is called, so that moving it isn't a change. */
function names(items: JsonNode[]): string[] | null {
  if (!items.length || !items.every((x) => x.type === 'object')) return null
  for (const want of ['id', '_id', 'uuid', 'key', 'name', 'code', 'slug', 'email', '@id', 'sku']) {
    const all = items.map((x) => { const v = (x as Extract<JsonNode, { type: 'object' }>).entries.find((e) => e.key === want)?.value; return v && !isBox(v) ? v.raw : null })
    if (all.every((v) => v !== null) && new Set(all).size === all.length) return all as string[]
  }
  return null
}

export function compareTrees(a: JsonNode, b: JsonNode): { root: Source; totals: Totals } {
  const totals: Totals = { added: 0, deleted: 0, changed: 0 }
  const only = (n: JsonNode, mark: 'added' | 'deleted') => { totals[mark]++; return paint(n, mark) }
  const go = (x: JsonNode, y: JsonNode): Source => {
    if (same(x, y)) return y
    if (x.type === 'object' && y.type === 'object') {
      const old = new Map(x.entries.map((e) => [e.key, e.value])), now = new Set(y.entries.map((e) => e.key))
      const entries = y.entries.map((e) => ({ ...e, value: old.has(e.key) ? go(old.get(e.key)!, e.value) : only(e.value, 'added') }))
      // What was deleted stays beside what stood before it
      x.entries.forEach((e, i) => { if (now.has(e.key)) return; const before = x.entries[i - 1]?.key; entries.splice(before === undefined ? 0 : entries.findIndex((q) => q.key === before) + 1, 0, { ...e, value: only(e.value, 'deleted') as JsonNode }) })
      return { type: 'object', entries, mark: 'inside' }
    }
    if (x.type === 'array' && y.type === 'array') {
      const kx = names(x.items), ky = names(y.items)
      if (kx && ky && (kx.some((k) => ky.includes(k)))) {
        const old = new Map(kx.map((k, i) => [k, x.items[i]])), now = new Set(ky)
        return { type: 'array', mark: 'inside', items: [...y.items.map((v, i) => (old.has(ky[i]) ? go(old.get(ky[i])!, v) : only(v, 'added'))), ...x.items.filter((_v, i) => !now.has(kx[i])).map((v) => only(v, 'deleted'))] }
      }
      return { type: 'array', mark: 'inside', items: pair(x.items, y.items).map(([p, q]) => (p && q ? go(p, q) : p ? only(p, 'deleted') : only(q!, 'added'))) }
    }
    totals.changed++
    if (isBox(x) || isBox(y)) return { ...paint(y, 'changed'), was: isBox(x) ? (x.type === 'object' ? `{${sizeOf(x)}}` : `[${sizeOf(x)}]`) : x.raw.replace(/^"|"$/g, '') }
    return { ...y, mark: 'changed', was: x.type === 'string' ? JSON.parse(x.raw) as string : x.raw }
  }
  return { root: go(a, b), totals }
}
/** Lines up two lists by what's the same in both (the longest run in order). */
function pair(a: JsonNode[], b: JsonNode[]): [JsonNode | null, JsonNode | null][] {
  let s = 0, ea = a.length, eb = b.length
  while (s < ea && s < eb && same(a[s], b[s])) s++
  while (ea > s && eb > s && same(a[ea - 1], b[eb - 1])) { ea--; eb-- }
  const out: [JsonNode | null, JsonNode | null][] = a.slice(0, s).map((x, i) => [x, b[i]]), n = ea - s, m = eb - s
  const gap = (x: JsonNode[], y: JsonNode[]) => { for (let i = 0; i < Math.max(x.length, y.length); i++) out.push([x[i] ?? null, y[i] ?? null]) }
  if (n * m > 1_000_000) gap(a.slice(s, ea), b.slice(s, eb))
  else {
    const ka = a.slice(s, ea).map((x) => writeJson(x, { indent: 0, sort: true })), kb = b.slice(s, eb).map((x) => writeJson(x, { indent: 0, sort: true }))
    const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = ka[i] === kb[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
    let i = 0, j = 0, fx: JsonNode[] = [], fy: JsonNode[] = []
    while (i < n || j < m) {
      if (i < n && j < m && ka[i] === kb[j]) { gap(fx, fy); fx = []; fy = []; out.push([a[s + i++], b[s + j++]]) } else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) fx.push(a[s + i++]); else fy.push(b[s + j++])
    }
    gap(fx, fy)
  }
  for (let i = ea; i < a.length; i++) out.push([a[i], b[eb + i - ea]])
  return out
}
