import { fromData, readJson, toData, writeJson, type Data } from './json'
import { guessDelimiter, readCsv } from './convert'
import { attempt, Problem } from './problem'

export type Align = 'left' | 'center' | 'right' | 'none'
export interface Table { rows: string[][]; align: Align[]; from: 'Markdown' | 'JSON' | 'CSV' }

const RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/
const cells = (line: string) => { const out = ['']; const s = line.trim().replace(/^\|/, ''); for (let i = 0; i < s.length; i++) { if (s[i] === '\\' && s[i + 1] === '|') { out[out.length - 1] += '|'; i++ } else if (s[i] === '|') out.push(''); else out[out.length - 1] += s[i] } if (!out.at(-1)!.trim() && out.length > 1) out.pop(); return out.map((c) => c.trim().replace(/<br\s*\/?>/gi, '\n')) }

export function readTable(text: string): Table {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim())
  let rows: string[][], align: Align[] = [], from: Table['from'] = 'CSV'
  if (lines[1] && RULE.test(lines[1]) && lines[0].includes('|')) {
    from = 'Markdown'
    align = cells(lines[1]).map((c) => (/^:.*:$/.test(c) ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : 'none'))
    rows = [cells(lines[0]), ...lines.slice(2).map(cells)]
  } else if (/^\s*\[/.test(text)) {
    from = 'JSON'
    const data = toData(readJson(text).root) as Data[]
    if (!data.length) throw new Problem('This list is empty.')
    const show = (d: Data | undefined) => (d === undefined || d === null ? '' : typeof d === 'string' ? d : writeJson(fromData(d), { indent: 0 }))
    if (data.every((d) => d instanceof Map)) { const names = [...new Set(data.flatMap((d) => [...(d as Map<string, Data>).keys()]))]; rows = [names, ...data.map((d) => names.map((n) => show((d as Map<string, Data>).get(n))))] } else if (data.every(Array.isArray)) rows = data.map((d) => (d as Data[]).map(show))
    else throw new Problem('A table needs a list of objects, like [{"name": "Asha"}].')
  } else rows = readCsv(text, guessDelimiter(text)).map((r) => r.map((c) => c.text))
  const wide = Math.max(0, ...rows.map((r) => r.length))
  if (!wide) throw new Problem('There’s no table in this.')
  rows = rows.map((r) => [...r, ...Array<string>(wide - r.length).fill('')])
  return { rows, from, align: Array.from({ length: wide }, (_, i) => align[i] ?? 'none') }
}
/** How wide a text looks: 中 takes two places, an accent none. */
const width = (s: string) => { let n = 0; for (const c of s) if (!/\p{M}|\u200d|\ufe0f/u.test(c)) n += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|\p{Extended_Pictographic}/u.test(c) ? 2 : 1; return n }

export function writeMarkdown(t: Table, { align, pad = true }: { align?: Align; pad?: boolean } = {}): string {
  const rows = t.rows.map((r) => r.map((c) => c.trim().replace(/\\(?=\|)/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, '<br>'))), how = t.align.map((a) => align ?? a)
  const w = how.map((_, i) => (pad ? Math.max(3, ...rows.map((r) => width(r[i]))) : 3))
  const cell = (s: string, i: number) => { const room = pad ? Math.max(0, w[i] - width(s)) : 0, before = how[i] === 'right' ? room : how[i] === 'center' ? Math.floor(room / 2) : 0; return ' '.repeat(before) + s + ' '.repeat(room - before) }
  const rule = how.map((a, i) => (a === 'center' ? `:${'-'.repeat(w[i] - 2)}:` : a === 'right' ? `${'-'.repeat(w[i] - 1)}:` : a === 'left' ? `:${'-'.repeat(w[i] - 1)}` : '-'.repeat(w[i])))
  const line = (c: string[]) => `| ${c.join(' | ')} |`
  return `${[line(rows[0].map(cell)), line(rule), ...rows.slice(1).map((r) => line(r.map(cell)))].join('\n')}\n`
}
export const writeCsv = (t: Table) => `${t.rows.map((r) => r.map((c) => (/[",\n]|^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n')}\n`
export const isMarkdownTable = (text: string) => { const r = attempt(() => readTable(text)); return r.ok && r.value.from === 'Markdown' }
