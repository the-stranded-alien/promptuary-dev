/** Where each card goes, and how to find the ones in view quickly. */
import { moreCard, type Card, type Row } from './model'

export const HEAD = 34, LINE = 24, PAD = 12, LETTER = 7.25, KEYS = 24, VALUES = 36
const GAP = 18, BETWEEN = 34, FAR = 92
export interface Edge { from: Card; row: number; to: Card; hue: number; mark?: Card['mark']; many?: boolean }
export interface Scene { cards: Card[]; edges: Edge[]; into: Map<Card, Edge[]>; out: Map<Card, Edge[]>; w: number; h: number; down: boolean; grid: Map<number, Card[]> }

export const cut = (s: string, n: number) => { const one = s.replace(/\s+/g, ' '); return one.length > n ? `${one.slice(0, n - 1)}…` : one }
export const shownText = (r: Row) => (r.was === undefined ? cut(r.kind === 'string' && !r.text ? '""' : r.text, VALUES) : `${cut(r.was, 16)} → ${cut(r.text, 17)}`)
export const keyRoom = (c: Card) => Math.min(KEYS, Math.max(0, ...c.rows.map((r) => r.key.length))) * LETTER
export function measure(c: Card) {
  const key = keyRoom(c), value = Math.max(0, ...c.rows.map((r) => shownText(r).length)) * LETTER
  const swatch = c.rows.some((r) => isColour(r)) ? 18 : 0
  c.w = Math.ceil(Math.max(c.more ? 170 : 148, PAD * 2 + key + (key ? 16 : 0) + value + swatch + (c.links.length ? 14 : 0), PAD * 2 + cut(c.title, 34).length * 7.8 + (c.note ? 18 + c.note.length * 6.4 : 0)))
  c.h = c.more ? 46 : HEAD + c.rows.length * LINE + (c.rows.length ? 8 : 0)
}
export const isColour = (r: Row) => r.kind === 'string' && r.text.length < 10 && /^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(r.text)
export const rowMiddle = (i: number) => HEAD + 4 + i * LINE + LINE / 2

const CELL = 900
const cellOf = (x: number, y: number) => x * 1_000_003 + y
export function finish(cards: Card[], edges: Edge[], down: boolean): Scene {
  let w = 0, h = 0
  const grid = new Map<number, Card[]>(), into = new Map<Card, Edge[]>(), out = new Map<Card, Edge[]>()
  for (const c of cards) {
    w = Math.max(w, c.x + c.w); h = Math.max(h, c.y + c.h)
    for (let x = Math.floor(c.x / CELL); x <= Math.floor((c.x + c.w) / CELL); x++) for (let y = Math.floor(c.y / CELL); y <= Math.floor((c.y + c.h) / CELL); y++) { const k = cellOf(x, y), l = grid.get(k); if (l) l.push(c); else grid.set(k, [c]) }
  }
  const put = (m: Map<Card, Edge[]>, c: Card, e: Edge) => { const l = m.get(c); if (l) l.push(e); else m.set(c, [e]) }
  for (const e of edges) { put(into, e.to, e); put(out, e.from, e) }
  return { cards, edges, into, out, w, h, down, grid }
}
export function inView(s: Scene, x: number, y: number, w: number, h: number): Card[] {
  const x0 = Math.max(0, Math.floor(x / CELL)), x1 = Math.min(Math.floor(s.w / CELL), Math.floor((x + w) / CELL)), y0 = Math.max(0, Math.floor(y / CELL)), y1 = Math.min(Math.floor(s.h / CELL), Math.floor((y + h) / CELL))
  const fits = (c: Card) => c.x < x + w && c.x + c.w > x && c.y < y + h && c.y + c.h > y
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > s.grid.size) return s.cards.filter(fits)
  const found = new Set<Card>()
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (const c of s.grid.get(cellOf(i, j)) ?? []) if (fits(c)) found.add(c)
  return [...found]
}
export const cardAt = (s: Scene, x: number, y: number) => (s.grid.get(cellOf(Math.floor(x / CELL), Math.floor(y / CELL))) ?? []).findLast((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) ?? null

/**
 * A tree that reads from left to right (or down). Each card stands in the middle of what it leads to,
 * and all cards of one level line up.
 */
export function layoutTree(root: Card, down: boolean): Scene {
  const cards: Card[] = [], edges: Edge[] = [], deep: number[] = []
  const across = (c: Card) => (down ? c.w : c.h), along = (c: Card) => (down ? c.h : c.w), room = down ? 28 : GAP
  // Work from a list, not by recursion: data can be a thousand levels deep
  const order: { card: Card; kids: Card[]; span: number }[] = [], at = new Map<Card, number>(), stack = [root]
  while (stack.length) {
    const card = stack.pop()!
    if (!card.w) measure(card)
    deep[card.depth] = Math.max(deep[card.depth] ?? 0, along(card))
    const kids: Card[] = []
    if (!card.more) {
      for (const l of card.links) if (l.open) { for (let i = 0; i < Math.min(l.shown, l.cards.length); i++) kids.push(l.cards[i]); if (l.shown < l.items.length) kids.push(moreCard(card, l)) }
      for (const k of kids) edges.push({ from: card, row: k.via!.row, to: k, hue: k.hue, mark: k.mark === 'inside' ? undefined : k.mark })
    }
    at.set(card, order.length); order.push({ card, kids, span: 0 }); cards.push(card)
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i])
  }
  const gaps = (kids: Card[]) => kids.reduce((n, k, i) => (i ? n + (k.via === kids[i - 1].via ? room : BETWEEN) : n), 0)
  for (let i = order.length - 1; i >= 0; i--) { const o = order[i]; o.span = Math.max(across(o.card), o.kids.reduce((n, k) => n + order[at.get(k)!].span, 0) + gaps(o.kids)) }
  const starts = deep.reduce<number[]>((l, _d, i) => [...l, i ? l[i - 1] + deep[i - 1] + FAR : 0], [])
  const place = (c: Card, a: number) => { if (down) { c.x = a; c.y = starts[c.depth] } else { c.y = a; c.x = starts[c.depth] } }
  const from = new Map<Card, number>([[root, 0]])
  for (const o of order) {
    const start = from.get(o.card)!, inside = o.kids.reduce((n, k) => n + order[at.get(k)!].span, 0) + gaps(o.kids)
    let a = start + (o.span - inside) / 2
    o.kids.forEach((k, i) => { if (i) a += k.via === o.kids[i - 1].via ? room : BETWEEN; from.set(k, a); a += order[at.get(k)!].span })
    place(o.card, start + (o.span - across(o.card)) / 2)
  }
  // From the last to the first: a card moves to the middle of its first and last child
  for (let i = order.length - 1; i >= 0; i--) {
    const { card, kids, span } = order[i]
    if (!kids.length) continue
    const mid = (c: Card) => (down ? c.x + c.w / 2 : c.y + c.h / 2), start = from.get(card)!
    place(card, Math.min(start + span - across(card), Math.max(start, (mid(kids[0]) + mid(kids.at(-1)!)) / 2 - across(card) / 2)))
  }
  return finish(cards, edges, down)
}
