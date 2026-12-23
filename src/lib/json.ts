/**
 * JSON that keeps every character of the values. JSON.parse turns 12345678901234567890 into
 * 12345678901234567000, moves keys that look like numbers, and drops repeated keys. A formatter
 * must do none of that, so this reads into a tree that holds the original text of each value.
 */
import { Problem } from './problem'

export type JsonNode =
  | { type: 'object'; entries: { raw: string; key: string; value: JsonNode }[] }
  | { type: 'array'; items: JsonNode[] }
  | { type: 'string' | 'number' | 'literal'; raw: string }

/** Values for converting. Maps keep the order of keys, whatever they are called. */
export type Data = null | boolean | number | bigint | string | Data[] | Map<string, Data>

const MAX_DEPTH = 1000
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const WORD = /[A-Za-z_$][\w$]*/y

export interface ReadJson { root: JsonNode; repeated: string[]; values: number; depth: number }

export function readJson(text: string, { lenient = false } = {}): ReadJson {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  let values = 0, deepest = 0
  const repeated = new Set<string>()
  const fail = (message: string, at = i): never => { throw new Problem(message, text, at) }

  const space = () => {
    for (;;) {
      const c = text[i]
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue }
      if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) {
        if (!lenient) fail('JSON can’t hold comments. Turn on “Allow comments and trailing commas” to read this anyway.')
        if (text[i + 1] === '/') { const end = text.indexOf('\n', i); i = end < 0 ? text.length : end }
        else { const end = text.indexOf('*/', i + 2); if (end < 0) fail('This comment is never closed.'); i = end + 2 }
        continue
      }
      return
    }
  }

  const string = (): string => {
    const start = i++
    for (;;) {
      const c = text.charCodeAt(i)
      if (Number.isNaN(c)) fail('This text is never closed. Add a " at its end.', start)
      if (c === 34) { i++; return text.slice(start, i) }
      if (c === 10 || c === 13) fail('Text can’t run over the end of a line. Close it with ", or write the line break as \\n.', start)
      if (c < 32) fail('There’s a control character in this text. Write a tab as \\t.')
      if (c === 92) {
        const e = text[i + 1]
        if (e === 'u') { if (!/^[\da-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail('\\u needs four digits after it, like \\u00e9.'); i += 6 }
        else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2
        else fail(`\\${e ?? ''} means nothing in JSON. For a backslash, write \\\\.`)
      } else i++
    }
  }

  const wrongWord = (): never => {
    WORD.lastIndex = i
    const word = WORD.exec(text)?.[0]
    const swap: Record<string, string> = { True: 'true', False: 'false', None: 'null', undefined: 'null', NaN: 'null', TRUE: 'true', FALSE: 'false', NULL: 'null', nil: 'null' }
    if (word && Object.hasOwn(swap, word)) return fail(`JSON doesn’t know ${word}. Write ${swap[word]}.`)
    if (word) return fail(`Text needs quotes: write "${word}".`)
    return fail(`“${text[i]}” can’t start a value.`)
  }

  const value = (depth: number): JsonNode => {
    if (depth > MAX_DEPTH) fail(`This is nested more than ${MAX_DEPTH} levels deep.`)
    deepest = Math.max(deepest, depth)
    values++
    const c = text[i]
    if (c === undefined) return fail(i === 0 || !text.trim() ? 'There’s nothing here.' : 'The text ends too early: a value is missing.')
    if (c === '{') {
      i++
      const entries: { raw: string; key: string; value: JsonNode }[] = [], seen = new Set<string>()
      space()
      if (text[i] === '}') { i++; return { type: 'object', entries } }
      for (;;) {
        if (text[i] === undefined) fail('The text ends too early: a } is missing.')
        if (text[i] === "'") fail('JSON uses double quotes: write "name", not \'name\'.')
        if (text[i] !== '"') { WORD.lastIndex = i; const w = WORD.exec(text)?.[0]; fail(w ? `Names need double quotes: write "${w}".` : `A name in double quotes should be here, not “${text[i]}”.`) }
        const raw = string(), key = JSON.parse(raw) as string
        if (seen.has(key)) repeated.add(key)
        seen.add(key)
        space()
        if (text[i] !== ':') fail(`A : is missing after ${raw.length > 40 ? 'this name' : raw}.`)
        i++; space()
        entries.push({ raw, key, value: value(depth + 1) })
        space()
        if (text[i] === ',') {
          const comma = i++
          space()
          if (text[i] === '}') { if (!lenient) fail('There’s a comma after the last item. Delete it.', comma); i++; return { type: 'object', entries } }
          continue
        }
        if (text[i] === '}') { i++; return { type: 'object', entries } }
        fail(text[i] === undefined ? 'The text ends too early: a } is missing.' : 'A comma or } is missing before this.')
      }
    }
    if (c === '[') {
      i++
      const items: JsonNode[] = []
      space()
      if (text[i] === ']') { i++; return { type: 'array', items } }
      for (;;) {
        items.push(value(depth + 1))
        space()
        if (text[i] === ',') {
          const comma = i++
          space()
          if (text[i] === ']') { if (!lenient) fail('There’s a comma after the last item. Delete it.', comma); i++; return { type: 'array', items } }
          continue
        }
        if (text[i] === ']') { i++; return { type: 'array', items } }
        fail(text[i] === undefined ? 'The text ends too early: a ] is missing.' : 'A comma or ] is missing before this.')
      }
    }
    if (c === '"') return { type: 'string', raw: string() }
    if (c === "'") return fail('JSON uses double quotes: write "text", not \'text\'.')
    for (const word of ['true', 'false', 'null']) if (text.startsWith(word, i) && !/[\w$]/.test(text[i + word.length] ?? '')) { i += word.length; return { type: 'literal', raw: word } }
    NUMBER.lastIndex = i
    const n = NUMBER.exec(text)?.[0]
    if (n) {
      if (/^-?0$/.test(n) && /\d/.test(text[i + n.length] ?? '')) return fail('Numbers can’t start with 0. If this is a code, put it in quotes.')
      if (/[\w.]/.test(text[i + n.length] ?? '')) return fail('This isn’t a number JSON can read. If it’s text, put it in quotes.')
      i += n.length
      return { type: 'number', raw: n }
    }
    if (c === '-' || c === '+' || c === '.') return fail('This isn’t a number JSON can read. Write numbers like 0.5 or -3.')
    return wrongWord()
  }

  space()
  const root = value(1)
  space()
  if (i < text.length) fail(root.type === 'object' || root.type === 'array' ? 'The JSON is complete before this. Delete the rest, or put the values in a list.' : 'There’s something after the value.')
  return { root, repeated: [...repeated], values, depth: deepest }
}

export interface WriteOptions { indent?: number | '\t'; sort?: boolean }

export function writeJson(root: JsonNode, { indent = 2, sort = false }: WriteOptions = {}): string {
  const step = indent === '\t' ? '\t' : ' '.repeat(indent)
  const out: string[] = []
  const go = (n: JsonNode, pad: string) => {
    if (n.type !== 'object' && n.type !== 'array') { out.push(n.raw); return }
    const [open, close] = n.type === 'object' ? '{}' : '[]'
    const inner = pad + step
    const count = n.type === 'object' ? n.entries.length : n.items.length
    if (!count) { out.push(open + close); return }
    out.push(open)
    const line = (k: number) => out.push(k ? ',' : '', step ? `\n${inner}` : '')
    if (n.type === 'object') {
      // By character code, the order most tools use. Sorting is stable, so repeated names keep theirs.
      const entries = sort ? [...n.entries].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)) : n.entries
      entries.forEach((e, k) => { line(k); out.push(e.raw, step ? ': ' : ':'); go(e.value, inner) })
    } else n.items.forEach((item, k) => { line(k); go(item, inner) })
    out.push(step ? `\n${pad}` : '', close)
  }
  go(root, '')
  return out.join('')
}

// ---------------------------------------------------------------- to and from plain values

const digits = (raw: string) => raw.replace(/[eE].*$/, '').replace(/[-.]/g, '').replace(/^0+/, '').replace(/0+$/, '').length

/** `rounded` is told about each number that has more digits than a computer keeps. */
export function toData(n: JsonNode, rounded?: (raw: string) => void): Data {
  if (n.type === 'object') return new Map(n.entries.map((e) => [e.key, toData(e.value, rounded)]))
  if (n.type === 'array') return n.items.map((x) => toData(x, rounded))
  if (n.type === 'string') return JSON.parse(n.raw) as string
  if (n.type === 'literal') return n.raw === 'null' ? null : n.raw === 'true'
  if (/^-?\d+$/.test(n.raw)) { const x = Number(n.raw); return Number.isSafeInteger(x) ? x : BigInt(n.raw) }
  const x = Number(n.raw)
  if (!Number.isFinite(x)) throw new Problem(`${n.raw} is too large to convert.`)
  if (digits(n.raw) > 17) rounded?.(n.raw)
  return x
}

/** `odd` is told about each value JSON can't hold (infinity, not a number). They become null. */
export function fromData(d: Data, odd?: () => void): JsonNode {
  if (d === null || typeof d === 'boolean') return { type: 'literal', raw: String(d) }
  if (typeof d === 'number' && !Number.isFinite(d)) { odd?.(); return { type: 'literal', raw: 'null' } }
  if (typeof d === 'number' || typeof d === 'bigint') return { type: 'number', raw: String(d) }
  if (typeof d === 'string') return { type: 'string', raw: JSON.stringify(d) }
  if (Array.isArray(d)) return { type: 'array', items: d.map((x) => fromData(x, odd)) }
  return { type: 'object', entries: [...d].map(([key, v]) => ({ raw: JSON.stringify(key), key, value: fromData(v, odd) })) }
}
