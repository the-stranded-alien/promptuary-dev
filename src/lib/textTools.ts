/** Changing the case of names, and tidying lines. */
export const CASES = [['none', 'Leave as it is'], ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['constant', 'CONSTANT_CASE'], ['kebab', 'kebab-case'], ['dot', 'dot.case'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['lower', 'lower case'], ['upper', 'UPPER CASE'], ['slug', 'web-address-slug']] as const
export type Case = (typeof CASES)[number][0]
export const ORDERS = [['none', 'Leave as it is'], ['az', 'A to Z'], ['za', 'Z to A'], ['short', 'Shortest first'], ['reverse', 'Turn around']] as const
export type Order = (typeof ORDERS)[number][0]

/** "parseHTTPResponse2" is parse, HTTP, Response2 */
const words = (s: string) => s.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
const big = (w: string) => { const [first = '', ...rest] = w; return first.toUpperCase() + rest.join('').toLowerCase() }

function lineTo(line: string, to: Case): string {
  if (to === 'lower') return line.toLowerCase()
  if (to === 'upper') return line.toUpperCase()
  if (to === 'title') return line.replace(/[\p{L}\p{N}][\p{L}\p{M}\p{N}’']*/gu, big)
  if (to === 'sentence') return line.toLowerCase().replace(/(^|[.!?]\s+)([^\p{L}\p{N}]*)(\p{L})/gu, (_, a: string, b: string, c: string) => a + b + c.toUpperCase())
  const w = words(to === 'slug' ? line.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[’']/g, '') : line)
  if (!w.length) return line
  const lead = to === 'slug' ? '' : /^\s*/.exec(line)![0], low = w.map((x) => x.toLowerCase())
  return lead + { camel: w.map((x, i) => (i ? big(x) : x.toLowerCase())).join(''), pascal: w.map(big).join(''), snake: low.join('_'), constant: low.join('_').toUpperCase(), kebab: low.join('-'), dot: low.join('.'), slug: low.join('-') }[to as 'camel']
}

export interface TextOptions { to: Case; order: Order; trim: boolean; blank: boolean; repeats: boolean; number: boolean }
export function change(text: string, o: TextOptions): string {
  let lines = text.replace(/\r\n?/g, '\n').split('\n')
  if (o.trim) lines = lines.map((l) => l.trim().replace(/[ \t]+/g, ' '))
  if (o.blank) lines = lines.filter((l) => l.trim())
  if (o.to !== 'none') lines = lines.map((l) => lineTo(l, o.to))
  if (o.repeats) lines = [...new Set(lines)]
  const by = new Intl.Collator('en-GB', { numeric: true }).compare
  if (o.order === 'az') lines.sort(by)
  if (o.order === 'za') lines.sort((a, b) => by(b, a))
  if (o.order === 'short') lines.sort((a, b) => a.length - b.length || by(a, b))
  if (o.order === 'reverse') lines.reverse()
  if (o.number) { const wide = String(lines.length).length; lines = lines.map((l, i) => `${String(i + 1).padStart(wide)}. ${l}`) }
  return lines.join('\n')
}

export interface Counts { characters: number; noSpaces: number; words: number; lines: number; sentences: number; bytes: number; minutes: number }
export function count(text: string): Counts {
  let characters = 0, noSpaces = 0
  // What people see as one character, such as 👩‍👩‍👧, counts once. Too slow for very long texts.
  if (text.length < 200_000) for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)) { characters++; if (segment.trim()) noSpaces++ }
  else { characters = [...text].length; noSpaces = [...text.replace(/\s/g, '')].length }
  const n = (text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}’'-]*/gu) ?? []).length
  return { characters, noSpaces, words: n, lines: text ? text.split(/\r\n?|\n/).length : 0, sentences: (text.match(/[^\s.!?][^.!?\n]*(?:[.!?]+(?=\s|$)|\n|$)/g) ?? []).length, bytes: new TextEncoder().encode(text).length, minutes: n / 230 }
}
