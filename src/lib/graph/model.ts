/**
 * Data as cards joined by lines. A card is an object or a list: its simple values are rows, and each
 * object or list inside is a row with a line to its own card. Cards are made only when they're opened,
 * so a file with a million values opens as fast as a small one draws.
 */
import type { JsonNode } from '../json'

export type Mark = 'added' | 'deleted' | 'changed' | 'inside'
/** What the comparison adds to a JSON: was this value added, deleted or changed? */
export type Source = JsonNode & { mark?: Mark; was?: string }
export type Kind = 'key' | 'string' | 'number' | 'word' | 'list' | 'more'

export interface Row { key: string; text: string; kind: Kind; mark?: Mark; was?: string; link?: Link; node?: Source }
export interface Link { row: number; items: Source[]; name: string; list: boolean; cards: Card[]; open: boolean; shown: number }
export interface Card {
  title: string; note: string; name: string; hue: number; rows: Row[]; links: Link[]; mark?: Mark
  parent: Card | null; via: Link | null; index: number; depth: number; source: Source | null
  /** for a card that stands for the items not shown yet */
  more?: Link
  x: number; y: number; w: number; h: number
}

export const ROWS = 40, PAGE = 25
export const isBox = (n: JsonNode): n is Extract<JsonNode, { type: 'object' | 'array' }> => n.type === 'object' || n.type === 'array'
export const sizeOf = (n: JsonNode) => (n.type === 'object' ? n.entries.length : n.type === 'array' ? n.items.length : 0)
const kindOf = (n: JsonNode): Kind => (n.type === 'string' ? 'string' : n.type === 'number' ? 'number' : 'word')
export const plainText = (n: JsonNode): string => { if (isBox(n)) return n.type === 'object' ? `{${sizeOf(n)}}` : `[${sizeOf(n)}]`; if (n.type !== 'string') return n.raw; try { return JSON.parse(n.raw) as string } catch { return n.raw } }

/** One colour for each kind of thing, in the order they're met: all "members" look alike. */
export class Hues {
  private seen = new Map<string, number>()
  of(name: string) { let h = this.seen.get(name); if (h === undefined) this.seen.set(name, h = this.seen.size % 5); return h }
}

const LABELS = ['name', 'title', 'label', 'displayName', 'fullName', 'username', 'key', 'id', 'code', 'sku', 'slug', 'type', 'email']
function labelOf(n: Source): string | null {
  if (n.type !== 'object') return null
  for (const want of LABELS) { const e = n.entries.find((x) => x.key.toLowerCase() === want.toLowerCase() && !isBox(x.value)); if (e) { const s = plainText(e.value).trim(); if (s && s !== 'null') return s } }
  return null
}

export function makeCard(source: Source, name: string, hues: Hues, place: { parent: Card | null; via: Link | null; index: number }): Card {
  const inList = !!place.via?.list, label = inList || !place.parent ? labelOf(source) : null, n = sizeOf(source)
  const card: Card = {
    title: label ?? (inList ? `${name} ${place.index + 1}` : name), note: inList ? `${(place.index + 1).toLocaleString('en-GB')} of ${place.via!.items.length.toLocaleString('en-GB')}` : source.type === 'array' ? `${n.toLocaleString('en-GB')} ${n === 1 ? 'item' : 'items'}` : '',
    name, hue: hues.of(name), rows: [], links: [], mark: source.mark, ...place, depth: place.parent ? place.parent.depth + 1 : 0, source, x: 0, y: 0, w: 0, h: 0,
  }
  const add = (key: string, value: Source, title: string) => {
    const row: Row = { key, text: plainText(value), kind: isBox(value) ? 'list' : kindOf(value), mark: value.mark, was: value.was, node: value }
    if (isBox(value) && sizeOf(value)) {
      // A list of objects needs no card of its own: its row leads to each of them
      const direct = value.type === 'array' && value.items.every((x) => isBox(x) && sizeOf(x) > 0)
      row.link = { row: card.rows.length, items: direct ? (value as { items: Source[] }).items : [value], name: title, list: direct, cards: [], open: false, shown: PAGE }
      card.links.push(row.link)
    }
    card.rows.push(row)
  }
  if (source.type === 'object') for (const e of source.entries.slice(0, ROWS)) add(e.key, e.value, e.key)
  else if (source.type === 'array') {
    if (n && source.items.every((x) => isBox(x) && sizeOf(x) > 0)) { const link: Link = { row: 0, items: source.items, name: place.parent ? name : 'item', list: true, cards: [], open: false, shown: PAGE }; card.links.push(link); card.rows.push({ key: 'items', text: `[${n}]`, kind: 'list', link, node: source }); return card }
    source.items.slice(0, ROWS).forEach((x, i) => add(String(i), x, `${name} ${i + 1}`))
  }
  if (n > ROWS) card.rows.push({ key: '', text: `and ${(n - ROWS).toLocaleString('en-GB')} more`, kind: 'more' })
  return card
}

/** Makes the cards behind a link that should be showing now. */
export function fill(card: Card, link: Link, hues: Hues) {
  const shown = Math.min(link.shown, link.items.length)
  for (let i = link.cards.length; i < shown; i++) link.cards.push(makeCard(link.items[i], link.name, hues, { parent: card, via: link, index: i }))
}
export function moreCard(card: Card, link: Link): Card {
  const left = link.items.length - link.shown
  return { title: `Show ${Math.min(left, 100).toLocaleString('en-GB')} more`, note: `${left.toLocaleString('en-GB')} hidden`, name: link.name, hue: link.cards[0]?.hue ?? 0, rows: [], links: [], parent: card, via: link, index: link.shown, depth: card.depth + 1, source: null, more: link, x: 0, y: 0, w: 0, h: 0 }
}
export const children = (c: Card): Card[] => c.links.flatMap((l) => (l.open ? l.cards.slice(0, l.shown) : []))

/** Opens level by level until about this many cards show. Changes come first when comparing. */
export function openUntil(root: Card, hues: Hues, most: number, only?: (l: Link) => boolean): number {
  let count = 1, level: Card[] = [root]
  while (level.length) {
    const next: Card[] = []
    for (const card of level) for (const link of card.links) {
      const cost = Math.min(link.shown, link.items.length)
      if (!link.open) { if ((only && !only(link)) || count + cost > most) continue; link.open = true; fill(card, link, hues); count += cost }
      next.push(...link.cards.slice(0, link.shown))
    }
    level = next
  }
  return count
}
export function closeAll(card: Card) { for (const l of card.links) { l.open = false; l.shown = PAGE; l.cards = [] } }

/** Where a value is, as JSONPath: $.members[2]['full name'] */
export type Way = (string | number)[]
export const wayText = (w: Way) => `$${w.map((s) => (typeof s === 'number' ? `[${s}]` : /^[A-Za-z_$][\w$]*$/.test(s) ? `.${s}` : `['${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`)).join('')}`
export function wayOf(card: Card): Way {
  const out: Way = []
  for (let c = card; c.parent && c.via; c = c.parent) {
    const row = c.parent.rows[c.via.row], from = c.parent.source!
    if (c.via.list) out.unshift(c.index)
    // The root list's only row stands for the list itself
    if (row.node !== from) out.unshift(from.type === 'array' ? Number(row.key) : row.key)
  }
  return out
}

export interface Hit { way: Way; key: boolean }
/** Every key and value that holds these words, in reading order. */
export function search(root: JsonNode, query: string, most = 1000): Hit[] {
  const q = query.toLowerCase(), hits: Hit[] = [], way: Way = []
  const go = (n: JsonNode) => {
    if (hits.length >= most) return
    if (n.type === 'object') for (const e of n.entries) { way.push(e.key); if (e.key.toLowerCase().includes(q)) hits.push({ way: [...way], key: true }); else if (!isBox(e.value) && plainText(e.value).toLowerCase().includes(q)) hits.push({ way: [...way], key: false }); if (isBox(e.value)) go(e.value); way.pop() }
    else if (n.type === 'array') n.items.forEach((x, i) => { way.push(i); if (isBox(x)) go(x); else if (plainText(x).toLowerCase().includes(q)) hits.push({ way: [...way], key: false }); way.pop() })
  }
  if (q) go(root)
  return hits
}
/** Opens the way to a value, and says on which card and row it is. */
export function reveal(root: Card, way: Way, hues: Hues): { card: Card; row: number } {
  let card = root, i = 0, row = -1
  while (i < way.length) {
    const from = card.source!, step = way[i]
    let at: number
    if (from.type === 'array' && card.links[0]?.items === from.items) at = 0
    else { at = card.rows.findIndex((r) => r.kind !== 'more' && r.key === String(step)); i++ }
    if (at < 0) return { card, row: -1 }
    row = at
    const link = card.rows[at].link
    if (!link || i >= way.length) return { card, row }
    const index = link.list ? Number(way[i++]) : 0
    link.open = true; link.shown = Math.max(link.shown, index + 1); fill(card, link, hues)
    card = link.cards[index]; row = -1
  }
  return { card, row }
}

/** Counts what's inside, for the line under the graph. */
export function countValues(root: JsonNode): { boxes: number; values: number } {
  let boxes = 0, values = 0
  const stack = [root]
  while (stack.length) { const n = stack.pop()!; if (n.type === 'object') { boxes++; for (const e of n.entries) stack.push(e.value) } else if (n.type === 'array') { boxes++; for (const x of n.items) stack.push(x) } else values++ }
  return { boxes, values }
}

/** A new version of the same data opens the same cards. Says whether it looks like the same data. */
export function openAgain(old: Card, next: Card, hues: Hues): boolean {
  let same = false
  const go = (a: Card, b: Card) => {
    for (const link of b.links) {
      const was = a.links.find((l) => a.rows[l.row].key === b.rows[link.row].key)
      if (!was) continue
      same = true
      if (!was.open) continue
      link.open = true; link.shown = was.shown; fill(b, link, hues)
      link.cards.forEach((c, i) => { if (was.cards[i]) go(was.cards[i], c) })
    }
  }
  go(old, next)
  return same
}
/** The value at a place, changed, renamed or (with null) taken out. Everything around it stays as it was. */
export function put(root: JsonNode, way: Way, value: JsonNode | null, name?: string): JsonNode {
  if (!way.length) return value ?? root
  const [step, ...rest] = way
  if (root.type === 'array') return { ...root, items: root.items.flatMap((x, i) => (i !== step ? [x] : rest.length ? [put(x, rest, value, name)] : value ? [value] : [])) }
  if (root.type !== 'object') return root
  return { ...root, entries: root.entries.flatMap((e) => (e.key !== step ? [e] : rest.length ? [{ ...e, value: put(e.value, rest, value, name) }] : value ? [name === undefined ? { ...e, value } : { key: name, raw: JSON.stringify(name), value }] : [])) }
}
export function valueAt(root: Source, way: Way): Source | null {
  let n: Source | undefined = root
  for (const s of way) n = n?.type === 'array' ? n.items[Number(s)] : n?.type === 'object' ? n.entries.find((e) => e.key === s)?.value : undefined
  return n ?? null
}
/** Every place where a comparison found something, in order. */
export function changes(root: Source): Way[] {
  const out: Way[] = [], way: Way = []
  const go = (n: Source) => {
    if (n.mark && n.mark !== 'inside') { out.push([...way]); return }
    if (n.mark !== 'inside') return
    if (n.type === 'object') for (const e of n.entries) { way.push(e.key); go(e.value); way.pop() }
    else if (n.type === 'array') n.items.forEach((x, i) => { way.push(i); go(x); way.pop() })
  }
  go(root)
  return out
}
