/** Reads XML into parts, checks that its tags fit together, and writes it tidy or small. */
import type { JsonNode } from './json'
import { Problem } from './problem'

type Part = { kind: 'open' | 'close' | 'empty' | 'text' | 'cdata' | 'comment' | 'other'; raw: string; name: string; at: number }
const NAME = '[\\p{L}_:][\\p{L}\\p{N}\\p{M}_:.\\-]*'
const TAG = new RegExp(`<(/?)(${NAME})((?:\\s+${NAME}\\s*=\\s*(?:"[^"<]*"|'[^'<]*'))*)\\s*(/?)>`, 'uy')

function parts(text: string): Part[] {
  const out: Part[] = [], open: Part[] = []
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0, root = false
  const until = (end: string, what: string) => { const e = text.indexOf(end, i); if (e < 0) throw new Problem(`This ${what} is never closed. It ends with ${end}`, text, i); return e + end.length }
  const add = (kind: Part['kind'], end: number, name = '') => { out.push({ kind, raw: text.slice(i, end), name, at: i }); i = end }
  while (i < text.length) {
    if (text[i] !== '<') {
      let end = text.indexOf('<', i); if (end < 0) end = text.length
      const s = text.slice(i, end), amp = /&(?!#\d+;|#x[\da-f]+;|[\p{L}_][\w.-]*;)/iu.exec(s)
      if (amp) throw new Problem('A lone & isn’t allowed. Write &amp;', text, i + amp.index)
      if (!open.length && s.trim()) throw new Problem(root ? 'There’s text after the last closing tag.' : 'XML starts with a tag, like <note>.', text, i + s.search(/\S/))
      add('text', end)
    } else if (text.startsWith('<!--', i)) add('comment', until('-->', 'comment'))
    else if (text.startsWith('<![CDATA[', i)) add('cdata', until(']]>', 'CDATA'))
    else if (text.startsWith('<?', i)) add('other', until('?>', 'instruction'))
    else if (/^<!DOCTYPE/i.test(text.slice(i, i + 9))) {
      const inner = /^<!DOCTYPE[^[>]*(\[[^]*?\]\s*)?>/i.exec(text.slice(i))
      if (!inner) throw new Problem('This DOCTYPE is never closed.', text, i)
      add('other', i + inner[0].length)
    } else {
      TAG.lastIndex = i
      const m = TAG.exec(text)
      if (!m) throw new Problem(tagProblem(text.slice(i, i + 2000)), text, i)
      const [raw, close, name, attributes, empty] = m
      const seen = new Set<string>()
      for (const a of attributes.matchAll(new RegExp(`(${NAME})\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'gu'))) { if (seen.has(a[1])) throw new Problem(`<${name}> has “${a[1]}” twice.`, text, i); seen.add(a[1]) }
      if (close) {
        const last = open.pop()
        if (!last) throw new Problem(`</${name}> closes nothing.`, text, i)
        if (last.name !== name) throw new Problem(`</${name}> closes <${last.name}>, from line ${text.slice(0, last.at).split('\n').length}. The names must be the same.`, text, i)
        add('close', i + raw.length, name)
      } else {
        if (!open.length) { if (root) throw new Problem('XML has one outermost tag. This is a second one.', text, i); root = true }
        add(empty ? 'empty' : 'open', i + raw.length, name)
        if (!empty) open.push(out.at(-1)!)
      }
    }
  }
  if (open.length) throw new Problem(`<${open.at(-1)!.name}> is never closed.`, text, open.at(-1)!.at)
  if (!root) throw new Problem('There’s no tag in this.')
  return out
}
function tagProblem(s: string): string {
  if (/^<\s/.test(s) || /^<[^\p{L}_:/]/u.test(s)) return 'A lone < isn’t allowed. Write &lt;'
  const end = s.indexOf('>')
  if (end < 0) return 'This tag is never closed. Add a >'
  if (/=\s*[^\s"'=>]/.test(s.slice(0, end).replace(/"[^"]*"|'[^']*'/g, '""'))) return 'Values of attributes need quotes, like id="7".'
  if ((s.slice(0, end).match(/"/g)?.length ?? 0) % 2) return 'A " is missing in this tag.'
  return 'This tag can’t be read. Attributes look like name="value", with a space between them.'
}

export interface XmlInfo { text: string; tags: number }
export function formatXml(text: string, { indent = '  ', comments = true } = {}): XmlInfo {
  const all = parts(text).filter((p) => comments || p.kind !== 'comment')
  const tidyTag = (raw: string) => raw.replace(/("[^"]*"|'[^']*')|\s+/g, (_a, q: string | undefined) => q ?? ' ').replace(/ ?(\/?>)$/, '$1').replace(/ ?= ?(?=["'])/g, '=')
  const out: string[] = []
  let depth = 0, tags = 0
  const line = (s: string) => out.push(indent.repeat(depth) + s)
  for (let i = 0; i < all.length; i++) {
    const p = all[i]
    if (p.kind === 'open') {
      tags++
      // Find its end. Where words and tags mix, spaces have a meaning, so it's kept as written.
      let level = 1, j = i, mixed = false
      while (level > 0) { const q = all[++j]; if (q.kind === 'open') level++; if (q.kind === 'close') level--; if (level === 1 && (q.kind === 'cdata' || (q.kind === 'text' && q.raw.trim()))) mixed = true }
      const inside = all.slice(i + 1, j)
      if (mixed || /xml:space\s*=\s*["']preserve/.test(p.raw)) {
        const simple = inside.every((q) => q.kind === 'text') && !/xml:space/.test(p.raw)
        line(tidyTag(p.raw) + (simple ? inside.map((q) => q.raw).join('').trim() : inside.map((q) => q.raw).join('')) + `</${p.name}>`)
        tags += inside.filter((q) => q.kind === 'open' || q.kind === 'empty').length
        i = j
      } else if (!inside.some((q) => q.kind !== 'text')) { line(tidyTag(p.raw) + `</${p.name}>`); i = j } else { line(tidyTag(p.raw)); depth++ }
    } else if (p.kind === 'close') { depth--; line(`</${p.name}>`) } else if (p.kind === 'text') continue
    else { if (p.kind === 'empty') tags++; line(p.kind === 'empty' ? tidyTag(p.raw) : p.raw.trim()) }
  }
  return { text: out.join(indent ? '\n' : ''), tags }
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const words = (s: string) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d: string, h: string, n: string) => { const c = d ? Number(d) : h ? parseInt(h, 16) : -1; return c >= 0 && c <= 0x10ffff ? String.fromCodePoint(c) : NAMED[n] ?? all })

/** XML as JSON: attributes are @name, words beside tags are #text, and a tag that repeats is a list. */
export function xmlToJson(text: string): JsonNode {
  type Tag = { name: string; entries: Map<string, JsonNode[]>; text: string }
  const str = (s: string): JsonNode => ({ type: 'string', raw: JSON.stringify(s) }), top: Tag = { name: '', entries: new Map(), text: '' }, open = [top]
  const put = (t: Tag, key: string, v: JsonNode) => { const l = t.entries.get(key); if (l) l.push(v); else t.entries.set(key, [v]) }
  const close = (t: Tag): JsonNode => {
    const s = t.text.trim()
    if (!t.entries.size) return str(s)
    if (s) put(t, '#text', str(s))
    return { type: 'object', entries: [...t.entries].map(([key, l]) => ({ key, raw: JSON.stringify(key), value: l.length > 1 ? { type: 'array', items: l } : l[0] })) }
  }
  for (const p of parts(text)) {
    const now = open.at(-1)!
    if (p.kind === 'text') now.text += words(p.raw)
    else if (p.kind === 'cdata') now.text += p.raw.slice(9, -3)
    else if (p.kind === 'open' || p.kind === 'empty') {
      const t: Tag = { name: p.name, entries: new Map(), text: '' }
      for (const a of p.raw.slice(p.name.length + 1).matchAll(new RegExp(`(${NAME})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'gu'))) put(t, `@${a[1]}`, str(words(a[2] ?? a[3])))
      if (p.kind === 'empty') put(now, p.name, close(t)); else open.push(t)
    } else if (p.kind === 'close') { open.pop(); put(open.at(-1)!, p.name, close(now)) }
  }
  return close(top)
}
