/** Checks a JSON against a JSON Schema, in words. */
import { Validator, type Schema, type SchemaDraft } from '@cfworker/json-schema'
import { readJson } from './json'
import { Problem } from './problem'

export interface Fault { where: string; what: string }
export interface Checked { faults: Fault[]; draft: string }
// These only say that something inside them is wrong, and that has its own message
const OUTER = ['properties', 'patternProperties', 'additionalProperties', 'items', 'prefixItems', 'additionalItems', '$ref', '$dynamicRef', '$recursiveRef', 'allOf', 'dependentSchemas', 'then', 'else', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames', 'contains']

const at = (root: unknown, pointer: string) => pointer.replace(/^#\/?/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s).replace(/~1/g, '/').replace(/~0/g, '~')).reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], root)
/** The rule at a place in the schema. A $ref on the way leads on to what it points at. */
function ruleAt(schema: unknown, pointer: string): unknown {
  let v = schema
  for (const step of pointer.replace(/^#\/?/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s).replace(/~1/g, '/').replace(/~0/g, '~'))) {
    v = (v as Record<string, unknown> | undefined)?.[step]
    if (step === '$ref' && typeof v === 'string') v = v.startsWith('#') ? at(schema, v) : undefined
  }
  return v
}
const show = (v: unknown) => { const s = JSON.stringify(v) ?? ''; return s.length > 60 ? `${s.slice(0, 57)}…` : s }
const place = (pointer: string) => pointer.replace(/^#/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s).replace(/~1/g, '/').replace(/~0/g, '~')).map((s) => (/^\d+$/.test(s) ? `[${s}]` : /^[\p{L}_$][\w$]*$/u.test(s) ? `.${s}` : `[${JSON.stringify(s)}]`)).join('').replace(/^\./, '') || 'The whole JSON'
const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)

export function checkSchema(text: string, schemaText: string): Checked {
  const parse = (t: string, what: string) => { try { readJson(t); return JSON.parse(t.replace(/^\ufeff/, '')) as unknown } catch (e) { const p = e as Problem; throw new Problem(`${what}${p.line ? `, line ${p.line}` : ''}: ${p.message}`) } }
  const schema = parse(schemaText, 'The schema'), data = parse(text, 'The JSON')
  if (typeof schema !== 'boolean' && (typeof schema !== 'object' || !schema || Array.isArray(schema))) throw new Problem('A schema is a JSON object, like {"type": "object"}.')
  const says = String((schema as { $schema?: string }).$schema ?? '')
  const draft: SchemaDraft = /draft-0?4/.test(says) ? '4' : /draft-0?[67]/.test(says) ? '7' : /2019-09/.test(says) ? '2019-09' : '2020-12'
  let result
  try { result = new Validator(schema as Schema, draft, false).validate(data) } catch (e) {
    const ref = /"([^"]+)"/.exec((e as Error).message)?.[1]
    throw new Problem(/ref/i.test((e as Error).message) ? `The schema points to ${ref ? `“${ref}”` : 'a part'} that isn’t in it. Dev doesn’t fetch schemas from other sites, so paste it into $defs.` : 'This schema can’t be used. Check its patterns and types.')
  }
  const faults: Fault[] = [], seen = new Set<string>()
  const push = (where: string, what: string) => { const k = where + what; if (!seen.has(k)) { seen.add(k); faults.push({ where, what }) } }
  for (const e of result.errors) {
    const rule = ruleAt(schema, e.keywordLocation), value = at(data, e.instanceLocation), where = place(e.instanceLocation), last = e.keywordLocation.split('/').at(-1)
    if (e.keyword === 'false') { push(where, 'isn’t allowed by the schema'); continue }
    if (OUTER.includes(e.keyword) && result.errors.some((o) => o !== e && (o.keywordLocation.startsWith(e.keywordLocation) || o.instanceLocation.startsWith(`${e.instanceLocation}/`)))) continue
    const say: Record<string, string> = {
      required: `needs ${/"([^"]*)"\.$/.exec(e.error)?.[1] ? `“${/"([^"]*)"\.$/.exec(e.error)![1]}”` : 'another property'}`, type: `is ${kind(value) === 'number' && String(rule) === 'integer' ? 'a number with decimals' : kind(value)}, but should be ${Array.isArray(rule) ? rule.join(' or ') : String(rule)}`,
      enum: `is ${show(value)}, but should be one of ${show(rule).replace(/^\[|\]$/g, '')}`, const: `is ${show(value)}, but should be ${show(rule)}`, minimum: `is ${show(value)}, but the least is ${show(rule)}`, maximum: `is ${show(value)}, but the most is ${show(rule)}`,
      exclusiveMinimum: `is ${show(value)}, but must be more than ${show(rule)}`, exclusiveMaximum: `is ${show(value)}, but must be less than ${show(rule)}`, multipleOf: `is ${show(value)}, but must be a multiple of ${show(rule)}`,
      minLength: `is too short: at least ${show(rule)} characters`, maxLength: `is too long: at most ${show(rule)} characters`, pattern: `is ${show(value)}, which doesn’t fit the pattern ${String(rule)}`, format: `is ${show(value)}, which isn’t a correct ${String(rule)}`,
      minItems: `needs at least ${show(rule)} items`, maxItems: `has more than ${show(rule)} items`, uniqueItems: 'has the same item twice', minProperties: `needs at least ${show(rule)} properties`, maxProperties: `has more than ${show(rule)} properties`,
      anyOf: 'fits none of the choices in anyOf', oneOf: 'must fit exactly one of the choices in oneOf', not: 'fits something it must not', contains: 'has no item that fits “contains”',
    }
    push(where, say[e.keyword] ?? `doesn’t fit “${last}”`)
  }
  if (!result.valid && !faults.length) push('The whole JSON', 'doesn’t fit the schema')
  return { faults, draft: draft === '7' ? 'draft 7' : draft === '4' ? 'draft 4' : draft }
}
