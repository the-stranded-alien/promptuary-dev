/** What did someone paste? The likely tools, best first. */
import { readColour } from './colour'
import { readCron } from './cron'
import { readJson } from './json'
import { cleanToken, readToken } from './jwt'
import { attempt } from './problem'
import { readTime } from './time'
import { inspect } from './uuid'
import { shellWords } from './curl'
import { guessFormat } from './graph/read'
import { imageKind } from './imageKind'
import { isMarkdownTable } from './markdownTable'
import { readMode, readNumber } from './numbers'
import { readPhrase } from './places'
import { readNet } from './subnet'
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
  if (/^\$(argon2(id|i|d)|2[abxy])\$/.test(s) && one) add('password-hash', 'a password hash', 'Check a password')
  if (/^-----BEGIN (TRUSTED |X509 )?CERTIFICATE-----/.test(s)) add('certificate', 'a certificate', 'Read the certificate')
  if (/^\$?\s*curl\s/.test(s) && !big && attempt(() => shellWords(s)).ok) add('curl-to-code', 'a cURL command', 'Turn it into code')
  if (/^data:image\//.test(s)) add('image-base64', 'a picture', 'Show the picture')
  if (one && /^https?:\/\/\S+$/i.test(s)) { add('url-parser', 'a link', 'Take the link apart'); add('website-to-pdf', 'a link', 'Save the website as a PDF'); add('qr-code', 'a link', 'Make a QR code') }
  if (/^(<\?xml[^>]*>\s*)?(<!--[^]*?-->\s*)?<svg[\s>]/.test(s)) add('svg-cleaner', 'an SVG', 'Clean the SVG')
  else if (/^<!doctype html|^<html[\s>]/i.test(s)) add('code-formatter', 'HTML', 'Tidy the HTML')
  if (/^<[?a-z_][^]*>$/i.test(s) && !/^<!doctype html|^<html/i.test(s)) { add('xml-formatter', 'XML', 'Format the XML'); add('json-graph', 'XML', 'See it as a graph') }
  if (/^\s*(--[^\n]*\n\s*)*create\s+(\w+\s+)*table\b/i.test(s)) add('schema-diagram', 'SQL tables', 'Draw the tables')
  if (/^\s*(--[^\n]*\n\s*)*(select\s[^]*\sfrom\s|insert\s+into\s|update\s+\S+\s+set\s|delete\s+from\s|with\s+\w+\s+as\s*\(|create\s+(\w+\s+)*table\s|alter\s+table\s)/i.test(s)) add('sql-formatter', 'SQL', 'Format the SQL')
  if (/^(---[^]*?---\s*)?(flowchart|graph)\s+(TB|TD|BT|RL|LR)\b|^(sequenceDiagram|classDiagram|stateDiagram(-v2)?|erDiagram|gantt|gitGraph|mindmap|journey)\b/.test(s)) add('mermaid-diagram', 'a Mermaid diagram', 'Draw the diagram')
  if (one && s.length < 100) {
    if (readPhrase(s)) add('time-zone-converter', 'a time in a place', 'Convert the time')
    if (/^(\d{1,3}(\.\d{1,3}){3}|[\da-f]*:[\da-f:.]*:[\da-f:.]*)(\/\d{1,3})?$/i.test(s) && attempt(() => readNet(s)).ok) add('ip-subnet', s.includes('/') ? 'a network' : 'an IP address', 'Look at the network')
    if (/^[-dl]?([r-][w-][xsS-]){2}[r-][w-][xtT-]$/.test(s) && attempt(() => readMode(s)).ok) add('chmod', 'file permissions', 'Explain the permissions')
    if (/^0[xbo][\da-f]+$/i.test(s) && attempt(() => readNumber(s, 10)).ok) add('number-base', 'a number', 'See it in every base')
    if (attempt(() => inspect(s)).ok && (s.includes('-') || /^[\da-f]{12}[1-8]/i.test(s) && /[a-f]/i.test(s))) add('uuid-generator', 'a UUID', 'Look inside the UUID')
    if (/^\d{9,19}$/.test(s) || /^\d{4}-\d\d-\d\d([T ]|$)/.test(s)) { if (attempt(() => readTime(s)).ok) add('unix-timestamp', /^\d+$/.test(s) ? 'a timestamp' : 'a date', 'Read the time') }
    if ((s.startsWith('#') || s.includes('(') || /^[a-z]+$/i.test(s)) && attempt(() => readColour(s)).ok) add('colour-converter', 'a colour', 'Convert the colour')
    if ((/^@\w+$/.test(s) || /^[\d*]\S*(\s+\S+){4}$/.test(s)) && attempt(() => readCron(s)).ok) add('cron-expression', 'a cron expression', 'Explain the schedule')
  }
  if (/^[{[]/.test(s)) {
    const read = big ? null : attempt(() => readJson(s))
    if (guessFormat(s) === 'jsonl') { add('json-graph', 'JSON Lines', 'See it as a graph') } else add('json-formatter', !read || read.ok ? 'JSON' : 'JSON with a mistake in it', !read || read.ok ? 'Format the JSON' : 'Find the mistake')
    if (!read || read.ok) { add('json-graph', 'JSON', 'See it as a graph'); add('convert-json-yaml-csv', 'JSON', 'Convert to YAML or CSV') }
  } else if (!out.length) {
    if (/%[\da-f]{2}/i.test(s) && !/\s/.test(s)) add('encode-decode', 'URL-encoded text', 'Decode it')
    else if (/&(#\d+|#x[\da-f]+|amp|lt|gt|quot|nbsp);/i.test(s)) add('encode-decode', 'HTML-escaped text', 'Decode it')
    else if (/^[\w+/-]{8,}={0,2}$/.test(s) && (/=$/.test(s) || (s.length % 4 === 0 && /\d|[+/]/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s))) && !big) {
      const picture = attempt(() => imageKind(base64ToBytes(s)))
      if (picture.ok && picture.value) add('image-base64', 'a picture in Base64', 'Show the picture')
      const text = attempt(() => bytesToText(base64ToBytes(s)))
      if (text.ok && !text.value.note) add('encode-decode', 'Base64', 'Decode it')
    }
    if (!one && !big && /^\s*\|?.*\|.*\n\s*\|?\s*:?-+/.test(s) && isMarkdownTable(s)) add('markdown-table', 'a Markdown table', 'Turn it into CSV or JSON')
    else if (!one) {
      const rows = s.split(/\r?\n/).slice(0, 5), cells = rows.map((r) => r.split(/[,;\t]/).length)
      if (/^---\s*$/m.test(s.slice(0, 200)) || rows.filter((r) => /^\s*(- )?[\w.-]+:(\s|$)/.test(r)).length > rows.length / 2) { add('convert-json-yaml-csv', 'YAML', 'Convert to JSON or CSV'); add('json-graph', 'YAML', 'See it as a graph') }
      else if (cells[0] > 1 && cells.every((c) => c === cells[0])) add('convert-json-yaml-csv', 'a table', 'Convert to JSON or YAML')
      if (out.some((g) => g.what === 'a table')) add('markdown-table', 'a table', 'Make a Markdown table')
    }
  }
  if (out.length < 3) add('text-tools', 'text', 'Count or change it')
  if (out.length < 3) add('encode-decode', 'text', 'Encode or decode')
  if (out.length < 3) add('hash-generator', 'text', 'Make a hash')
  return out.slice(0, 3)
}
export const formatOf = (s: string) => (/^\s*[{[]/.test(s) ? 'json' : detect(s).some((g) => g.what === 'YAML') ? 'yaml' : 'csv')
export function encodingOf(s: string): 'url' | 'html' | 'base64' | null {
  const what = detect(s).find((g) => g.tool === 'encode-decode')?.what
  return what === 'URL-encoded text' ? 'url' : what === 'HTML-escaped text' ? 'html' : what === 'Base64' ? 'base64' : null
}
