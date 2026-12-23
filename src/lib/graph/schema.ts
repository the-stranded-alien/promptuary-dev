/** Tables and types as cards, with a line from each reference to what it points at. */
import dagre from '@dagrejs/dagre'
import { fromData, readJson, toData, type Data } from '../json'
import { Problem } from '../problem'
import { toSchema } from '../types'
import { finish, measure, type Edge, type Scene } from './scene'
import type { Card, Row } from './model'

export interface Part { name: string; rows: { key: string; type: string; note?: string; to?: string; many?: boolean }[]; note?: string }

// ---------------------------------------------------------------- JSON Schema
const get = (d: Data | undefined, k: string) => (d instanceof Map ? d.get(k) : undefined)
const pascal = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) ?? ['Item']).map((w) => w[0].toUpperCase() + w.slice(1)).join('')
export function schemaParts(schema: Data): Part[] {
  const parts: Part[] = [], byPath = new Map<string, string>(), names = new Set<string>()
  const at = (ref: string) => ref.replace(/^#\/?/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s).replace(/~1/g, '/').replace(/~0/g, '~')).reduce<Data | undefined>((d, k) => (Array.isArray(d) ? d[Number(k)] : get(d, k)), schema)
  const unique = (s: string) => { let n = s; for (let i = 2; names.has(n); i++) n = `${s}${i}`; names.add(n); return n }
  const box = (d: Data | undefined) => !!(get(d, 'properties') || get(d, 'allOf'))
  // A type in words, and the card it leads to
  const say = (d: Data | undefined, name: string, path: string): { type: string; to?: string; many?: boolean } => {
    const ref = get(d, '$ref')
    if (typeof ref === 'string') { const goal = at(ref); return ref.startsWith('#') && (box(goal) || get(goal, 'enum')) ? { type: '', to: add(goal!, ref === '#' ? 'Root' : ref.split('/').at(-1)!, ref) } : goal ? say(goal, name, ref) : { type: ref.split('/').at(-1)! } }
    const choices = (get(d, 'anyOf') ?? get(d, 'oneOf')) as Data[] | undefined
    if (Array.isArray(choices)) { const all = choices.map((c, i) => say(c, name, `${path}/${i}`)), lead = all.find((a) => a.to); return { type: all.map((a) => a.to ?? a.type).join(' | '), to: lead?.to, many: lead?.many } }
    if (box(d)) return { type: '', to: add(d!, String(get(d, 'title') ?? name), path) }
    const t = get(d, 'type'), type = Array.isArray(t) ? t.join(' | ') : typeof t === 'string' ? t : ''
    const items = get(d, 'items') as Data | undefined
    if (type.startsWith('array') || items) { const inner = say(items, name.replace(/s$/, ''), `${path}/items`); return { type: inner.to ? '' : `${inner.type || 'any'}[]`, to: inner.to, many: true } }
    const list = get(d, 'enum')
    if (Array.isArray(list)) return { type: list.map((x) => JSON.stringify(x)).join(' | ') }
    const format = get(d, 'format')
    return { type: (type || 'any') + (typeof format === 'string' ? ` (${format})` : '') }
  }
  const add = (d: Data, name: string, path: string): string => {
    const have = byPath.get(path)
    if (have) return have
    const title = unique(pascal(name)), part: Part = { name: title, rows: [] }
    byPath.set(path, title); parts.push(part)
    const list = get(d, 'enum')
    if (Array.isArray(list)) { part.note = 'choices'; part.rows = list.map((x) => ({ key: String(x), type: '' })); return title }
    const from = [d, ...((get(d, 'allOf') as Data[] | undefined) ?? [])]
    from.forEach((f, i) => {
      const ref = get(f, '$ref'), whole = typeof ref === 'string' ? at(ref) : undefined
      if (i && whole) { part.rows.push({ key: 'extends', type: '', to: add(whole, (ref as string).split('/').at(-1)!, ref as string) }); return }
      const required = (get(f, 'required') as Data[] | undefined) ?? []
      for (const [k, v] of (get(f, 'properties') as Map<string, Data> | undefined) ?? []) { const s = say(v, k, `${path}/properties/${k}`); part.rows.push({ key: k, ...s, type: (s.to && !s.type ? s.to + (s.many ? '[]' : '') : s.type) + (required.includes(k) ? '' : '?') }) }
    })
    return title
  }
  if (box(schema)) add(schema, String(get(schema, 'title') ?? 'Root'), '#')
  else if (get(schema, 'items')) say(schema, String(get(schema, 'title') ?? 'Items'), '#')
  for (const group of ['$defs', 'definitions']) for (const [k, v] of (get(schema, group) as Map<string, Data> | undefined) ?? []) if (box(v) || get(v, 'enum')) add(v, k, `#/${group}/${k}`)
  const api = get(get(schema, 'components'), 'schemas')
  if (api instanceof Map) for (const [k, v] of api) if (box(v) || get(v, 'enum')) add(v, k, `#/components/schemas/${k}`)
  return parts
}

// ---------------------------------------------------------------- SQL
const bare = (s: string) => s.split('.').at(-1)!.replace(/^["`[]|["`\]]$/g, '')
const WORD = '(?:"[^"]+"|`[^`]+`|\\[[^\\]]+\\]|[\\w$]+)', TABLE = `${WORD}(?:\\s*\\.\\s*${WORD})*`
export function sqlParts(sql: string): Part[] {
  const text = sql.replace(/--[^\n]*|\/\*[^]*?\*\//g, ' '), parts: Part[] = []
  const link = (part: Part, column: string, table: string) => { const row = part.rows.find((r) => r.key.toLowerCase() === bare(column).toLowerCase()); if (row) { row.to = bare(table); row.note = row.note === 'PK' ? 'PK, FK' : 'FK' } }
  for (const m of text.matchAll(new RegExp(`CREATE\\s+(?:(?:GLOBAL|LOCAL|TEMP|TEMPORARY|UNLOGGED|EXTERNAL)\\s+)*TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(${TABLE})\\s*\\(`, 'gi'))) {
    const part: Part = { name: bare(m[1]), rows: [] }, columns: string[] = ['']
    let depth = 1, i = m.index + m[0].length, quote = ''
    for (; i < text.length && depth; i++) { const c = text[i]; if (quote) { if (c === quote) quote = '' } else if (c === "'" || c === '"' || c === '`') quote = c; else if (c === '(') depth++; else if (c === ')') depth--; if (!depth) break; if (c === ',' && depth === 1 && !quote) columns.push(''); else columns[columns.length - 1] += c }
    const later: (() => void)[] = []
    for (const raw of columns) {
      const c = raw.trim().replace(/\s+/g, ' '), rule = c.replace(new RegExp(`^CONSTRAINT ${WORD} `, 'i'), '')
      const key = /^PRIMARY KEY[^(]*\(([^)]*)\)/i.exec(rule), foreign = new RegExp(`^FOREIGN KEY[^(]*\\(([^)]*)\\) ?REFERENCES (${TABLE})`, 'i').exec(rule)
      if (key) { later.push(() => { for (const k of key[1].split(',')) { const r = part.rows.find((x) => x.key.toLowerCase() === bare(k.trim().split(' ')[0]).toLowerCase()); if (r) r.note = 'PK' } }); continue }
      if (foreign) { later.push(() => { for (const k of foreign[1].split(',')) link(part, k.trim(), foreign[2].trim()) }); continue }
      if (!c || /^(UNIQUE|KEY|INDEX|CHECK|EXCLUDE|FULLTEXT|SPATIAL|LIKE|PERIOD)\b/i.test(rule)) continue
      const col = new RegExp(`^(${WORD}) ?(.*)$`).exec(c)
      if (!col) continue
      const type = /^((?:double precision|character varying|timestamp with(?:out)? time zone|time with(?:out)? time zone|[\w.]+(?: unsigned)?)(?: ?\([^)]*\))?(?:\[\])*)/i.exec(col[2])?.[1] ?? '', rest = col[2].slice(type.length)
      const row = { key: bare(col[1]), type: type.toLowerCase() + (/NOT NULL|PRIMARY KEY/i.test(rest) ? '' : '?'), note: /PRIMARY KEY/i.test(rest) ? 'PK' : undefined }
      part.rows.push(row)
      const to = new RegExp(`REFERENCES (${TABLE})`, 'i').exec(rest)
      if (to) later.push(() => link(part, col[1], to[1].trim()))
    }
    later.forEach((f) => f())
    parts.push(part)
  }
  if (!parts.length) throw new Problem('There’s no CREATE TABLE in this SQL.')
  for (const m of text.matchAll(new RegExp(`ALTER\\s+TABLE\\s+(?:ONLY\\s+|IF\\s+EXISTS\\s+)*(${TABLE})[^;]*?FOREIGN\\s+KEY\\s*\\(([^)]*)\\)\\s*REFERENCES\\s+(${TABLE})`, 'gi'))) { const p = parts.find((x) => x.name.toLowerCase() === bare(m[1]).toLowerCase()); if (p) for (const k of m[2].split(',')) link(p, k.trim(), m[3].trim()) }
  return parts
}

export interface Drawn { scene: Scene; from: string }
export function schemaScene(text: string, down = false): Drawn {
  let parts: Part[], from: string
  if (/\bCREATE\s+(\w+\s+)*TABLE\b/i.test(text)) { parts = sqlParts(text); from = 'SQL tables' } else {
    const { root } = readJson(text, { lenient: true }), data = toData(root)
    const is = ['$schema', '$defs', 'definitions', 'properties', 'components', '$ref'].some((k) => get(data, k)) && !(Array.isArray(data))
    from = is ? (get(data, 'components') ? 'OpenAPI' : 'JSON Schema') : 'the shape of your JSON'
    parts = schemaParts(is ? data : toData(fromData(toSchema(data))))
  }
  if (!parts.length) throw new Problem('There are no objects to draw in this.')
  const cards: Card[] = parts.map((p, i) => {
    const rows: Row[] = p.rows.slice(0, 80).map((r) => ({ key: r.key, text: r.type + (r.note ? `  ${r.note}` : ''), kind: r.to ? 'key' : /string|char|text|uuid/i.test(r.type) ? 'string' : /int|num|dec|float|double|real|serial/i.test(r.type) ? 'number' : 'word' }))
    const c: Card = { title: p.name, name: p.name, note: p.note ?? '', hue: i % 5, rows, links: [], parent: null, via: null, index: i, depth: 0, source: null, x: 0, y: 0, w: 0, h: 0 }
    measure(c)
    return c
  })
  const byName = new Map(cards.map((c) => [c.name.toLowerCase(), c])), edges: Edge[] = []
  parts.forEach((p, i) => p.rows.slice(0, 80).forEach((r, row) => { const to = r.to && byName.get(r.to.toLowerCase()); if (to) edges.push({ from: cards[i], row, to, hue: to.hue, many: r.many }) }))
  const g = new dagre.graphlib.Graph({ multigraph: true })
  g.setGraph({ rankdir: down ? 'TB' : 'LR', nodesep: 36, ranksep: 110, edgesep: 14, marginx: 0, marginy: 0 })
  g.setDefaultEdgeLabel(() => ({}))
  cards.forEach((c, i) => g.setNode(String(i), { width: c.w, height: c.h }))
  edges.forEach((e, i) => { if (e.from !== e.to) g.setEdge(String(e.from.index), String(e.to.index), {}, String(i)) })
  dagre.layout(g)
  let x0 = Infinity, y0 = Infinity
  cards.forEach((c, i) => { const n = g.node(String(i)); c.x = n.x - c.w / 2; c.y = n.y - c.h / 2; x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y) })
  for (const c of cards) { c.x -= x0; c.y -= y0 }
  return { scene: finish(cards, edges, down), from }
}
