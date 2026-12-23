/** Types that fit a JSON, in several languages. Items of a list are read together, so what's sometimes missing gets a ?. */
import type { Data } from './json'

type Shape = { basic: Set<string>; list: Shape | null; object: Map<string, { shape: Shape; seen: number }> | null; objects: number }
const empty = (): Shape => ({ basic: new Set(), list: null, object: null, objects: 0 })

function add(s: Shape, d: Data) {
  if (d === null) s.basic.add('null')
  else if (Array.isArray(d)) { s.list ??= empty(); for (const x of d) add(s.list, x) } else if (d instanceof Map) {
    s.object ??= new Map(); s.objects++
    for (const [k, v] of d) { let p = s.object.get(k); if (!p) s.object.set(k, p = { shape: empty(), seen: 0 }); p.seen++; add(p.shape, v) }
  } else s.basic.add(typeof d === 'bigint' ? 'number' : typeof d)
}

const pascal = (s: string) => { const w = (s.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').match(/[\p{L}\p{N}]+/gu) ?? []).map((x) => x[0].toUpperCase() + x.slice(1)).join(''); return /^\p{L}/u.test(w) ? w : `Item${w}` }
const one = (s: string) => (/ies$/.test(s) && s.length > 4 ? s.replace(/ies$/, 'y') : /(ss|us|is|news|series)$/i.test(s) ? s : /(ch|sh|x|ss)es$/.test(s) ? s.replace(/es$/, '') : s.replace(/s$/, ''))
const TAKEN = ['Array', 'Object', 'String', 'Number', 'Boolean', 'Date', 'Map', 'Set', 'Record', 'Error', 'Function', 'Symbol', 'Promise']

export function toTypeScript(data: Data, { root = 'Root', style = 'interface' as 'interface' | 'type', exported = true } = {}): string {
  const top = empty(), made: { name: string; body: string }[] = [], names = new Set<string>()
  add(top, data)
  const write = (s: Shape, name: string): string => {
    const all = [...s.basic].filter((b) => b !== 'null')
    if (s.object) all.push(object(s, name))
    if (s.list) { const inner = write(s.list, one(name)); all.push(/[ |]/.test(inner) ? `(${inner})[]` : `${inner}[]`) }
    if (s.basic.has('null')) all.push('null')
    return all.join(' | ') || 'unknown'
  }
  const object = (s: Shape, name: string): string => {
    if (!s.object!.size) return 'Record<string, unknown>'
    const place = made.push({ name: '', body: '' }) - 1
    const body = [...s.object!].map(([k, p]) => `  ${/^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(k) ? k : JSON.stringify(k)}${p.seen < s.objects ? '?' : ''}: ${write(p.shape, pascal(k))}`).join('\n')
    const twin = made.find((m, i) => i !== place && m.body === body && m.name)
    if (twin) { made.splice(place, 1); return twin.name }
    let final = TAKEN.includes(name) ? `${name}Item` : name
    for (let n = 2; names.has(final); n++) final = `${name}${n}`
    names.add(final); made[place] = { name: final, body }
    return final
  }
  const rootName = pascal(root || 'Root')
  const text = write(top, rootName)
  const lead = exported ? 'export ' : ''
  const blocks = made.map((m) => (style === 'type' ? `${lead}type ${m.name} = {\n${m.body}\n}` : `${lead}interface ${m.name} {\n${m.body}\n}`))
  if (text !== rootName) { let n = names.has(rootName) ? `${rootName}List` : rootName; while (names.has(n)) n += 'List'; blocks.unshift(`${lead}type ${n} = ${text}`) }
  return `${blocks.join('\n\n')}\n`
}

// ---------------------------------------------------------------- other languages
const shapeOf = (d: Data) => { const s = empty(); add(s, d); return s }
const snake = (s: string) => (s.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2').match(/[\p{L}\p{N}]+/gu) ?? ['field']).join('_').toLowerCase().replace(/^(?=\d)/, 'n')
const RUST = 'as break const continue crate else enum extern false fn for if impl in let loop match mod move mut pub ref return self static struct super trait true type unsafe use where while async await dyn abstract box do final macro override priv typeof unsized virtual yield try'.split(' ')
const PYTHON = 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ')

export type Lang = 'typescript' | 'go' | 'rust' | 'python' | 'schema'
export const LANGS = [['typescript', 'TypeScript'], ['go', 'Go'], ['rust', 'Rust'], ['python', 'Python'], ['schema', 'JSON Schema']] as const
/** Go, Rust and Python: one struct or class for each object. */
export function toStructs(data: Data, lang: 'go' | 'rust' | 'python', root = 'Root'): string {
  const made: { name: string; text: string; body: string }[] = [], names = new Set<string>(), used = { value: false }
  // A whole number stays whole only if every one of them is
  const whole = new WeakMap<Shape, boolean>()
  const scan = (s: Shape, d: Data) => { if (Array.isArray(d)) d.forEach((x) => scan(s.list!, x)); else if (d instanceof Map) for (const [k, v] of d) scan(s.object!.get(k)!.shape, v); else if (typeof d === 'number' || typeof d === 'bigint') whole.set(s, (whole.get(s) ?? true) && (typeof d === 'bigint' || Number.isInteger(d))) }
  const top = shapeOf(data); scan(top, data)
  const T = { go: { any: 'any', string: 'string', int: 'int64', float: 'float64', boolean: 'bool' }, rust: { any: 'serde_json::Value', string: 'String', int: 'i64', float: 'f64', boolean: 'bool' }, python: { any: 'Any', string: 'str', int: 'int', float: 'float', boolean: 'bool' } }[lang]
  const write = (s: Shape, name: string): string => {
    const basic = [...s.basic].filter((b) => b !== 'null')
    if (basic.length + (s.object ? 1 : 0) + (s.list ? 1 : 0) !== 1) { used.value = true; return T.any }
    if (s.list) { const inner = write(s.list, one(name)); return lang === 'go' ? `[]${inner}` : lang === 'rust' ? `Vec<${inner}>` : `list[${inner}]` }
    if (s.object) return struct(s, name)
    return basic[0] === 'number' ? (whole.get(s) ? T.int : T.float) : T[basic[0] as 'string' | 'boolean']
  }
  const struct = (s: Shape, name: string): string => {
    if (!s.object!.size) { used.value = true; return lang === 'go' ? 'map[string]any' : lang === 'rust' ? 'serde_json::Value' : 'dict[str, Any]' }
    const place = made.push({ name: '', text: '', body: '' }) - 1, taken = new Set<string>()
    const fields = [...s.object!].map(([k, p]) => {
      const inner = write(p.shape, pascal(k)), missing = p.seen < s.objects, empty = missing || p.shape.basic.has('null')
      let id = lang === 'go' ? pascal(k).replace(/Id$/, 'ID').replace(/Url$/, 'URL') : snake(k)
      if (lang === 'python' && PYTHON.includes(id)) id += '_'
      if (lang === 'rust' && RUST.includes(id)) id = id === 'self' || id === 'super' || id === 'crate' ? `${id}_` : `r#${id}`
      while (taken.has(id)) id += '2'
      taken.add(id)
      if (lang === 'go') return `\t${id} ${empty && !/^(\[|map|any)/.test(inner) ? '*' : ''}${inner} \`json:"${k}${missing ? ',omitempty' : ''}"\``
      if (lang === 'rust') return `${id.replace(/^r#/, '') === k ? '' : `    #[serde(rename = ${JSON.stringify(k)})]\n`}${missing ? '    #[serde(skip_serializing_if = "Option::is_none")]\n' : ''}    pub ${id}: ${empty ? `Option<${inner}>` : inner},`
      return `    ${id}: ${empty ? `${inner} | None = None` : inner}${id === k ? '' : `  # ${JSON.stringify(k)} in the JSON`}`
    })
    // Python wants the fields without a value first
    const body = (lang === 'python' ? [...fields.filter((f) => !f.includes('= None')), ...fields.filter((f) => f.includes('= None'))] : fields).join('\n'), twin = made.find((m, i) => i !== place && m.name && m.body === body)
    if (twin) { made.splice(place, 1); return twin.name }
    let final = name
    for (let n = 2; names.has(final) || TAKEN.includes(final); n++) final = `${name}${n}`
    names.add(final)
    made[place] = { name: final, body, text: lang === 'go' ? `type ${final} struct {\n${body}\n}` : lang === 'rust' ? `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${final} {\n${body}\n}` : `@dataclass\nclass ${final}:\n${body}` }
    return final
  }
  const name = pascal(root || 'Root'), whole_ = write(top, name)
  const list = names.has(name) ? `${name}List` : name, alias = whole_ === name ? [] : [lang === 'go' ? `type ${list} ${whole_}` : lang === 'rust' ? `pub type ${list} = ${whole_};` : `${list} = ${whole_}`]
  // Python reads from the top, so what's used comes first
  const blocks = lang === 'python' ? [...made.map((m) => m.text).reverse(), ...alias] : [...alias, ...made.map((m) => m.text)]
  const head = lang === 'go' ? 'package main' : lang === 'rust' ? 'use serde::{Deserialize, Serialize};' : `from dataclasses import dataclass${used.value ? '\nfrom typing import Any' : ''}`
  return `${[head, ...blocks].join(lang === 'python' ? '\n\n\n' : '\n\n')}\n`
}
export function toSchema(data: Data): Data {
  const whole = new WeakMap<Shape, boolean>()
  const top = shapeOf(data), scan = (s: Shape, d: Data) => { if (Array.isArray(d)) d.forEach((x) => scan(s.list!, x)); else if (d instanceof Map) for (const [k, v] of d) scan(s.object!.get(k)!.shape, v); else if (typeof d === 'number' || typeof d === 'bigint') whole.set(s, (whole.get(s) ?? true) && (typeof d === 'bigint' || Number.isInteger(d))) }
  scan(top, data)
  const write = (s: Shape): Map<string, Data> => {
    const types: string[] = [...s.basic].map((b) => (b === 'number' && whole.get(s) ? 'integer' : b))
    const out = new Map<string, Data>()
    if (s.object) types.push('object')
    if (s.list) types.push('array')
    if (types.length) out.set('type', types.length === 1 ? types[0] : types)
    if (s.object) { out.set('properties', new Map([...s.object].map(([k, p]) => [k, write(p.shape)]))); const need = [...s.object].filter(([, p]) => p.seen === s.objects).map(([k]) => k); if (need.length) out.set('required', need) }
    if (s.list) out.set('items', write(s.list))
    return out
  }
  return new Map<string, Data>([['$schema', 'https://json-schema.org/draft/2020-12/schema'], ...write(top)])
}
