/** JSONPath as in RFC 9535. The values shown come from the original text, so long numbers stay exact. */
import { JSONPathEnvironment } from 'json-p3'
import { readJson, writeJson, type JsonNode } from './json'
import { wayText } from './graph/model'
import { Problem } from './problem'

const environment = new JSONPathEnvironment()
export interface Match { path: string; text: string }

function find(root: JsonNode, location: (string | number)[]): JsonNode {
  let n = root
  for (const step of location) {
    if (n.type === 'array') n = n.items[Number(step)]
    else if (n.type === 'object') n = n.entries.findLast((e) => e.key === String(step))!.value
  }
  return n
}
export function queryJson(text: string, path: string): Match[] {
  const { root } = readJson(text)
  let compiled
  try { compiled = environment.compile(path.trim()) } catch (e) {
    const why = (e as Error).message.replace(/\s*\([^)]*\)?$/, '')
    throw new Problem(path.trim().startsWith('$') ? `This path can’t be read: ${why}.` : 'A path starts with $, which stands for the whole JSON.')
  }
  return [...compiled.query(JSON.parse(text.replace(/^\ufeff/, '')))].map((n) => ({ path: wayText(n.location), text: writeJson(find(root, n.location), { indent: 2 }) }))
}
export const matchesText = (m: Match[]) => (m.length ? writeJson({ type: 'array', items: m.map((x) => readJson(x.text).root) }) : '')
