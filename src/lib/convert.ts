/** JSON, YAML and CSV, each to the others. */
import { parseAllDocuments, stringify } from 'yaml'
import { fromData, readJson, toData, writeJson, type Data } from './json'
import { listText, plural, Problem } from './problem'

export type Format = 'json' | 'yaml' | 'csv'
export interface ConvertOptions {
  /** spaces for JSON and YAML */
  indent: number
  /** the first row of a CSV holds the names of the columns */
  header: boolean
  /** read 12 and true in a CSV as a number and a yes, not as text */
  types: boolean
  delimiter: 'auto' | ',' | ';' | '\t'
}
export const CONVERT_DEFAULTS: ConvertOptions = { indent: 2, header: true, types: true, delimiter: 'auto' }

// ---------------------------------------------------------------- CSV

/** The separator used most in the first line, outside quotes. */
export function guessDelimiter(text: string): ',' | ';' | '\t' {
  const count = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (const c of text) {
    if (c === '"') quoted = !quoted
    else if (!quoted && c === '\n') { if (count[','] + count[';'] + count['\t']) break }
    else if (!quoted && (c === ',' || c === ';' || c === '\t')) count[c]++
  }
  return count['\t'] > count[','] && count['\t'] >= count[';'] ? '\t' : count[';'] > count[','] ? ';' : ','
}

interface Cell { text: string; quoted: boolean }
export function readCsv(text: string, delimiter: string): Cell[][] {
  const rows: Cell[][] = []
  let row: Cell[] = [], i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  const endRow = () => { if (row.length > 1 || row[0].text || row[0].quoted) rows.push(row); row = [] }
  while (i < text.length) {
    if (text[i] === '"') {
      const start = i++
      let value = ''
      for (;;) {
        const end = text.indexOf('"', i)
        if (end < 0) throw new Problem('A quote opens here and never closes.', text, start)
        value += text.slice(i, end)
        i = end + 1
        if (text[i] !== '"') break
        value += '"'; i++
      }
      if (i < text.length && text[i] !== delimiter && text[i] !== '\n' && text[i] !== '\r') throw new Problem('There’s text after a closing quote. Write a quote inside a value as "".', text, i)
      row.push({ text: value, quoted: true })
    } else {
      const start = i
      while (i < text.length && text[i] !== delimiter && text[i] !== '\n' && text[i] !== '\r') i++
      row.push({ text: text.slice(start, i), quoted: false })
    }
    if (text[i] === delimiter) { i++; if (i === text.length) row.push({ text: '', quoted: false }); continue }
    endRow()
    if (text[i] === '\r') i++
    if (text[i] === '\n') i++
  }
  if (row.length) endRow()
  return rows
}

const typed = ({ text, quoted }: Cell): Data => {
  if (quoted) return text
  if (text === 'true' || text === 'false') return text === 'true'
  // Only when nothing is lost: 007, 1.50 and phone numbers with + stay text
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    if (String(Number(text)) === text) return Number(text)
    if (/^-?[1-9]\d*$/.test(text)) return BigInt(text)
  }
  return text
}

function unique(name: string, taken: { has(n: string): boolean }): string {
  if (!taken.has(name)) return name
  let n = 2
  while (taken.has(`${name}_${n}`)) n++
  return `${name}_${n}`
}

function csvToData(text: string, o: ConvertOptions, notes: string[]): Data {
  const rows = readCsv(text, o.delimiter === 'auto' ? guessDelimiter(text) : o.delimiter)
  if (!rows.length) throw new Problem('There’s nothing here.')
  const cell = (c: Cell) => (o.types ? typed(c) : c.text)
  if (!o.header) return rows.map((r) => r.map(cell))
  const width = rows.reduce((n, r) => Math.max(n, r.length), 0)
  const names = new Set<string>()
  for (let i = 0; i < width; i++) names.add(unique(rows[0][i]?.text.trim() || `column_${i + 1}`, names))
  const columns = [...names]
  if (rows[0].slice(0, width).some((c, i) => c.text.trim() !== columns[i])) notes.push('Columns with no name, or a repeated one, were given their own.')
  const uneven = rows.slice(1).filter((r) => r.length !== rows[0].length).length
  if (uneven) notes.push(`${plural(uneven, 'row')} ${uneven === 1 ? 'has' : 'have'} more or fewer values than the first. Missing ones are left out.`)
  return rows.slice(1).map((r) => new Map(r.map((c, i) => [columns[i], cell(c)])))
}

function dataToCsv(data: Data, o: ConvertOptions, notes: string[]): string {
  const d = o.delimiter === 'auto' ? ',' : o.delimiter
  let list = data
  if (list instanceof Map) {
    // {"users": [ … ]} holds one table
    const tables = [...list].filter(([, v]) => Array.isArray(v) && v.some((x) => x instanceof Map))
    if (list.size && tables.length === 1) {
      const left = [...list.keys()].filter((k) => k !== tables[0][0])
      notes.push(`The table is the list in “${tables[0][0]}”.${left.length ? ` Not in the CSV: ${listText(left.slice(0, 5))}${left.length > 5 ? ' and more' : ''}.` : ''}`)
      list = tables[0][1]
    } else list = [list]
  }
  if (!Array.isArray(list)) throw new Problem('CSV is a table, so it needs a list of items. This is a single value.')
  if (!list.length) return ''
  const plain = (v: Data): string => (v === null ? '' : typeof v === 'object' ? writeJson(fromData(v), { indent: 0 }) : String(v))
  const quote = (s: string) => (s.includes(d) || /["\n\r]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)
  // A row with one empty value would be a blank line, which readers skip
  const line = (cells: string[]) => (cells.length === 1 && cells[0] === '' ? '""' : cells.map(quote).join(d))
  if (list.every((x) => Array.isArray(x))) return list.map((r) => line((r as Data[]).map(plain))).join('\n') + '\n'
  let nested = false, lists = false
  const flat = (item: Data): Map<string, string> => {
    const out = new Map<string, string>()
    const go = (v: Data, path: string) => {
      if (v instanceof Map && v.size) { if (path) nested = true; for (const [k, x] of v) go(x, path ? `${path}.${k}` : k) }
      else { if (Array.isArray(v)) lists = true; out.set(unique(path || 'value', out), plain(v)) }
    }
    if (!(item instanceof Map && !item.size)) go(item, '')
    return out
  }
  const rows = list.map(flat)
  const columns = [...new Set(rows.flatMap((r) => [...r.keys()]))]
  if (nested) notes.push('Values inside other values became columns with a dot, like address.city.')
  if (lists) notes.push('Lists inside a row are written as JSON.')
  return [...(o.header ? [line(columns)] : []), ...rows.map((r) => line(columns.map((c) => r.get(c) ?? '')))].join('\n') + '\n'
}

// ---------------------------------------------------------------- YAML

function tidy(v: unknown): Data {
  if (typeof v === 'bigint') return v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v
  if (v === undefined) return null
  if (Array.isArray(v)) return v.map(tidy)
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k !== null && typeof k === 'object' ? writeJson(fromData(tidy(k)), { indent: 0 }) : String(k), tidy(x)]))
  return v as Data
}

function yamlToData(text: string, notes: string[]): Data {
  if (!text.trim()) throw new Problem('There’s nothing here.')
  const docs = parseAllDocuments(text, { intAsBigInt: true, merge: true })
  const list = Array.isArray(docs) ? docs : []
  for (const doc of list) {
    const e = doc.errors[0]
    if (e) throw new Problem(e.message.replace(/ at line \d+, column \d+:[\s\S]*$/, '').replace(/\.?$/, '.'), text, e.pos[0])
    if (doc.warnings.length) notes.push(doc.warnings[0].message.split(' at line')[0] + '.')
  }
  if (/(^|\s)#/m.test(text)) notes.push('Comments in YAML aren’t kept.')
  let values: Data[]
  try { values = list.map((doc) => tidy(doc.toJS({ mapAsMap: true, maxAliasCount: 100 }))) } catch { throw new Problem('This YAML repeats itself through aliases too many times to expand safely.') }
  if (values.length > 1) notes.push(`${values.length} documents became one list.`)
  return values.length > 1 ? values : (values[0] ?? null)
}

// ---------------------------------------------------------------- both ways

export interface Converted { text: string; notes: string[] }

export function convert(text: string, from: Format, to: Format, options: Partial<ConvertOptions> = {}): Converted {
  const o = { ...CONVERT_DEFAULTS, ...options }
  const notes: string[] = []
  let data: Data
  if (from === 'json') {
    const read = readJson(text)
    const rounded: string[] = []
    data = toData(read.root, (raw) => rounded.push(raw))
    if (read.repeated.length) notes.push(`${listText(read.repeated.slice(0, 3).map((k) => `“${k}”`))} ${read.repeated.length === 1 ? 'is' : 'are'} there more than once. Only the last one is kept.`)
    if (rounded.length) notes.push(`${plural(rounded.length, 'number')} with more than 17 digits ${rounded.length === 1 ? 'was' : 'were'} rounded.`)
  } else data = from === 'yaml' ? yamlToData(text, notes) : csvToData(text, o, notes)

  if (to === 'csv') return { text: dataToCsv(data, o, notes), notes }
  if (to === 'yaml') {
    // yaml-1.1: also quotes no, on and yes, which older readers take for true and false
    return { text: stringify(data, { indent: Math.max(1, o.indent), lineWidth: 0, compat: 'yaml-1.1', aliasDuplicateObjects: false }), notes }
  }
  let odd = 0
  const out = writeJson(fromData(data, () => { odd++ }), { indent: o.indent })
  if (odd) notes.push('JSON has no infinity or “not a number”, so those became null.')
  return { text: out + '\n', notes }
}
