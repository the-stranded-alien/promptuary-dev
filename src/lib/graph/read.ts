/** Any of the formats people have, as one kind of tree. */
import { convert } from '../convert'
import { readJson, type JsonNode } from '../json'
import { attempt, Problem } from '../problem'
import { xmlToJson } from '../xml'

export type DataFormat = 'json' | 'jsonl' | 'yaml' | 'xml' | 'csv'
export const DATA_FORMATS = [['auto', 'Automatic'], ['json', 'JSON'], ['jsonl', 'JSON Lines'], ['yaml', 'YAML'], ['xml', 'XML'], ['csv', 'CSV']] as const
export const FORMAT_NAMES: Record<DataFormat, string> = { json: 'JSON', jsonl: 'JSON Lines', yaml: 'YAML', xml: 'XML', csv: 'CSV' }

export function guessFormat(text: string): DataFormat {
  const s = text.slice(0, 20_000).trimStart()
  if (s.startsWith('<')) return 'xml'
  if (/^[{[]/.test(s)) {
    // Each line whole by itself, and more than one of them
    const lines = s.split('\n').filter((l) => l.trim())
    return lines.length > 1 && /^\{.*\}\s*$/.test(lines[0]) && /^\{/.test(lines[1]) && attempt(() => readJson(lines[0])).ok ? 'jsonl' : 'json'
  }
  if (/^("|-?\d[\d.eE+-]*\s*$|true\s*$|false\s*$|null\s*$)/.test(s) && attempt(() => readJson(text)).ok) return 'json'
  const rows = s.split(/\r?\n/).filter((l) => l.trim()).slice(0, 8)
  if (/^(---|%YAML)/.test(s) || rows.filter((r) => /^\s*(- )?["']?[\w .$/@-]+["']?:(\s|$)/.test(r) || /^\s*(- |#)/.test(r)).length > rows.length / 2) return 'yaml'
  return 'csv'
}
export function readData(text: string, format: DataFormat, { lenient = true } = {}): JsonNode {
  if (format === 'json') return readJson(text, { lenient }).root
  if (format === 'xml') return xmlToJson(text)
  if (format === 'jsonl') {
    const items: JsonNode[] = []
    let at = 0
    for (const line of text.split('\n')) {
      if (line.trim()) { const r = attempt(() => readJson(line).root); if (r.ok) items.push(r.value); else throw new Problem(r.problem.message, text, at + (r.problem.at ?? 0)) }
      at += line.length + 1
    }
    return { type: 'array', items }
  }
  return readJson(convert(text, format, 'json').text).root
}
