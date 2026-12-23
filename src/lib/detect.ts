/** What did someone paste? The likely tools, best first. */
import { readColour } from './colour'
import { readCron } from './cron'
import { readJson } from './json'
import { cleanToken, readToken } from './jwt'
import { attempt } from './problem'
import { readTime } from './time'
import { inspect } from './uuid'
import { base64ToBytes, bytesToText } from './encode'

export interface Guess { tool: string; what: string; action: string }

export function detect(input: string): Guess[] {
  const s = input.trim()
  if (!s) return []
  // A look at the start is enough for big texts
  const big = s.length > 200_000, one = !s.includes('\n')
  const out: Guess[] = []
  const add = (tool: string, what: string, action: string) => { if (!out.some((g) => g.tool === tool)) out.push({ tool, what, action }) }
  const token = !big && cleanToken(s)
  if (token && /^ey[\w-]+\.ey[\w-]*\.[\w-]*$/.test(token) && attempt(() => readToken(token)).ok) add('jwt-decoder', 'a JWT', 'Read the token')
  if (one && s.length < 100) {
    if (attempt(() => inspect(s)).ok && (s.includes('-') || /^[\da-f]{12}[1-8]/i.test(s) && /[a-f]/i.test(s))) add('uuid-generator', 'a UUID', 'Look inside the UUID')
    if (/^\d{9,19}$/.test(s) || /^\d{4}-\d\d-\d\d([T ]|$)/.test(s)) { if (attempt(() => readTime(s)).ok) add('unix-timestamp', /^\d+$/.test(s) ? 'a timestamp' : 'a date', 'Read the time') }
    if ((s.startsWith('#') || s.includes('(') || /^[a-z]+$/i.test(s)) && attempt(() => readColour(s)).ok) add('colour-converter', 'a colour', 'Convert the colour')
    if ((/^@\w+$/.test(s) || /^[\d*]\S*(\s+\S+){4}$/.test(s)) && attempt(() => readCron(s)).ok) add('cron-expression', 'a cron expression', 'Explain the schedule')
  }
  if (/^[{[]/.test(s)) {
    const read = big ? null : attempt(() => readJson(s))
    add('json-formatter', !read || read.ok ? 'JSON' : 'JSON with a mistake in it', !read || read.ok ? 'Format the JSON' : 'Find the mistake')
    if (!read || read.ok) add('convert-json-yaml-csv', 'JSON', 'Convert to YAML or CSV')
  } else if (!out.length) {
    if (/%[\da-f]{2}/i.test(s) && !/\s/.test(s)) add('encode-decode', 'URL-encoded text', 'Decode it')
    else if (/&(#\d+|#x[\da-f]+|amp|lt|gt|quot|nbsp);/i.test(s)) add('encode-decode', 'HTML-escaped text', 'Decode it')
    else if (/^[\w+/-]{8,}={0,2}$/.test(s) && (/=$/.test(s) || (s.length % 4 === 0 && /\d|[+/]/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s))) && !big) {
      const text = attempt(() => bytesToText(base64ToBytes(s)))
      if (text.ok && !text.value.note) add('encode-decode', 'Base64', 'Decode it')
    }
    if (!one) {
      const rows = s.split(/\r?\n/).slice(0, 5), cells = rows.map((r) => r.split(/[,;\t]/).length)
      if (/^---\s*$/m.test(s.slice(0, 200)) || rows.filter((r) => /^\s*(- )?[\w.-]+:(\s|$)/.test(r)).length > rows.length / 2) add('convert-json-yaml-csv', 'YAML', 'Convert to JSON or CSV')
      else if (cells[0] > 1 && cells.every((c) => c === cells[0])) add('convert-json-yaml-csv', 'a table', 'Convert to JSON or YAML')
    }
  }
  if (out.length < 3) add('compare-text', 'text', 'Compare with another text')
  if (out.length < 3) add('encode-decode', 'text', 'Encode or decode')
  if (out.length < 3) add('hash-generator', 'text', 'Make a hash')
  return out.slice(0, 3)
}
export const formatOf = (s: string) => (/^\s*[{[]/.test(s) ? 'json' : detect(s).some((g) => g.what === 'YAML') ? 'yaml' : 'csv')
export function encodingOf(s: string): 'url' | 'html' | 'base64' | null {
  const what = detect(s).find((g) => g.tool === 'encode-decode')?.what
  return what === 'URL-encoded text' ? 'url' : what === 'HTML-escaped text' ? 'html' : what === 'Base64' ? 'base64' : null
}
