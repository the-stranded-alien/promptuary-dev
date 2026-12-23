/** Draws a scene with a pen. One pen draws on a canvas and the other writes SVG, so both look the same. */
import type { Card } from './model'
import { cut, HEAD, inView, isColour, keyRoom, KEYS, LINE, PAD, rowMiddle, shownText, type Edge, type Scene } from './scene'

export interface Look { paper: string; dots: string; card: string; line: string; soft: string; ink: string; muted: string; faint: string; accent: string; hues: { ink: string; fill: string; edge: string; solid: string; title: string; note: string; on: string }[]; string: string; number: string; word: string; marks: Record<'added' | 'deleted' | 'changed', { ink: string; fill: string; edge: string }>; shade: string; strong: boolean }
type Corners = number | [number, number, number, number]
export interface Pen {
  box(x: number, y: number, w: number, h: number, r: Corners, fill: string | null, stroke?: string, wide?: number): void
  text(s: string, x: number, y: number, size: number, fill: string, o?: { mono?: boolean; bold?: boolean; end?: boolean; middle?: boolean }): void
  curve(x1: number, y1: number, x2: number, y2: number, down: boolean, stroke: string, wide: number, dash?: boolean): void
  alpha(a: number): void
}
const SANS = "'Inter Variable', Inter, system-ui, sans-serif", MONO = "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace"

export function canvasPen(g: CanvasRenderingContext2D): Pen {
  let font = ''
  g.textBaseline = 'middle'
  return {
    box(x, y, w, h, r, fill, stroke, wide = 1) { if (r === 0 && fill && !stroke) { g.fillStyle = fill; g.fillRect(x, y, w, h); return } g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill() } if (stroke) { g.strokeStyle = stroke; g.lineWidth = wide; g.stroke() } },
    text(s, x, y, size, fill, o = {}) { const f = `${o.bold ? 600 : 450} ${size}px ${o.mono ? MONO : SANS}`; if (f !== font) g.font = font = f; g.textAlign = o.end ? 'right' : o.middle ? 'center' : 'left'; g.fillStyle = fill; g.fillText(s, x, y + 0.5) },
    curve(x1, y1, x2, y2, down, stroke, wide, dash) { g.beginPath(); g.moveTo(x1, y1); if (down) { const b = (y2 - y1) * 0.55; g.bezierCurveTo(x1, y1 + b, x2, y2 - b, x2, y2) } else { const b = Math.max(36, (x2 - x1) * 0.55); g.bezierCurveTo(x1 + b, y1, x2 - b, y2, x2, y2) } g.strokeStyle = stroke; g.lineWidth = wide; g.setLineDash(dash ? [6, 5] : []); g.stroke(); if (dash) g.setLineDash([]) },
    alpha(a) { g.globalAlpha = a },
  }
}
export function svgPen(): Pen & { parts: string[] } {
  const parts: string[] = [], n = (v: number) => String(Math.round(v * 10) / 10), esc = (s: string) => [...s].filter((c) => c >= ' ').join('').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return {
    parts,
    box(x, y, w, h, r, fill, stroke, wide = 1) {
      const paint = `fill="${fill ?? 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${wide}"` : ''}`
      if (typeof r === 'number') parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" ${paint}/>`)
      else { const [a, b, c, d] = r; parts.push(`<path d="M${n(x + a)} ${n(y)}H${n(x + w - b)}${b ? `a${b} ${b} 0 0 1 ${b} ${b}` : ''}V${n(y + h - c)}${c ? `a${c} ${c} 0 0 1 -${c} ${c}` : ''}H${n(x + d)}${d ? `a${d} ${d} 0 0 1 -${d} -${d}` : ''}V${n(y + a)}${a ? `a${a} ${a} 0 0 1 ${a} -${a}` : ''}z" ${paint}/>`) }
    },
    text(s, x, y, size, fill, o = {}) { parts.push(`<text x="${n(x)}" y="${n(y)}" dy=".35em" font-size="${size}" fill="${fill}" class="${o.mono ? 'm' : 's'}${o.bold ? ' b' : ''}"${o.end ? ' text-anchor="end"' : o.middle ? ' text-anchor="middle"' : ''}>${esc(s)}</text>`) },
    curve(x1, y1, x2, y2, down, stroke, wide, dash) { const b = down ? (y2 - y1) * 0.55 : Math.max(36, (x2 - x1) * 0.55); parts.push(`<path d="M${n(x1)} ${n(y1)}C${down ? `${n(x1)} ${n(y1 + b)} ${n(x2)} ${n(y2 - b)}` : `${n(x1 + b)} ${n(y1)} ${n(x2 - b)} ${n(y2)}`} ${n(x2)} ${n(y2)}" fill="none" stroke="${stroke}" stroke-width="${wide}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`) },
    alpha() { /* files show everything at full strength */ },
  }
}

export interface Shown { selected?: Card | null; row?: number; hover?: Card | null; near?: Set<Card> | null; found?: { card: Card; row: number } | null; at?: (c: Card) => { x: number; y: number } }
const home = (c: Card) => c
export function ends(e: Edge, down: boolean, at: (c: Card) => { x: number; y: number } = home): [number, number, number, number] {
  const a = at(e.from), b = at(e.to)
  if (down) return [a.x + e.from.w / 2, a.y + e.from.h, b.x + e.to.w / 2, b.y]
  // A line to a card on its left, or to itself, still leaves on the right
  return [a.x + e.from.w, a.y + (e.row < 0 ? HEAD / 2 : rowMiddle(e.row)), b.x, b.y + HEAD / 2]
}

function drawCard(p: Pen, c: Card, l: Look, zoom: number, s: Shown) {
  const { x, y } = (s.at ?? home)(c), hue = l.hues[c.hue % l.hues.length], mark = c.mark && c.mark !== 'inside' ? l.marks[c.mark] : null
  const edge = mark?.edge ?? (l.strong ? l.line : hue.edge), picked = s.selected === c
  if (zoom < 0.16) { p.box(x, y, c.w, c.h, 0, mark?.edge ?? hue.solid); return }
  if (c.more) { p.box(x, y, c.w, c.h, 10, l.card, hue.edge, 1.5); if (zoom > 0.3) { p.text(c.title, x + PAD, y + 16, 12.5, hue.ink, { bold: true }); p.text(c.note, x + PAD, y + 32, 11, l.muted) } return }
  if (picked) p.box(x - 4, y - 4, c.w + 8, c.h + 8, 14, null, l.accent, 2.5)
  if (zoom > 0.3 && !l.strong) { p.box(x - 1, y + 3, c.w + 2, c.h + 1, 11, l.shade); p.box(x, y + 1, c.w, c.h + 1, 10, l.shade) }
  p.box(x, y, c.w, c.h, 10, l.card, edge, mark || l.strong ? 1.75 : 1.25)
  p.box(x + 0.6, y + 0.6, c.w - 1.2, HEAD - 0.6, c.rows.length ? [9.4, 9.4, 0, 0] : 9.4, mark?.fill ?? hue.fill)
  if (zoom < 0.34) {
    // Too small to read: bars show how full the card is
    p.box(x + PAD, y + 12, Math.min(c.w - PAD * 2, c.title.length * 7), 9, 4, mark?.ink ?? hue.title)
    c.rows.forEach((r, i) => p.box(x + PAD, y + rowMiddle(i) - 4, Math.min(c.w - PAD * 2, (r.key.length + shownText(r).length) * 6), 7, 3, l.soft))
    return
  }
  p.text(cut(c.title, 34), x + PAD, y + HEAD / 2 + 0.5, 13, mark?.ink ?? hue.title, { bold: true })
  if (c.note) p.text(c.note, x + c.w - PAD, y + HEAD / 2 + 0.5, 11, mark ? l.muted : hue.note, { end: true })
  const values = x + PAD + keyRoom(c) + (keyRoom(c) ? 16 : 0)
  c.rows.forEach((r, i) => {
    const my = y + rowMiddle(i), m = r.mark && r.mark !== 'inside' ? l.marks[r.mark] : null
    if (m) p.box(x + 4, my - LINE / 2 + 1, c.w - 8, LINE - 2, 5, m.fill)
    else if ((picked && s.row === i) || (s.found?.card === c && s.found.row === i)) p.box(x + 4, my - LINE / 2 + 1, c.w - 8, LINE - 2, 5, l.hues[2].fill, l.hues[2].edge)
    else if (i) p.box(x + PAD, my - LINE / 2, c.w - PAD * 2, 0.6, 0, l.soft)
    if (r.kind === 'more') { p.text(r.text, x + PAD, my, 11.5, l.muted); return }
    if (r.key) p.text(cut(r.key, KEYS), x + PAD, my, 12, l.muted, { mono: true })
    let vx = values
    if (isColour(r)) { p.box(vx, my - 6, 12, 12, 3, r.text, l.line); vx += 18 }
    const fill = m?.ink ?? (r.kind === 'string' ? l.string : r.kind === 'number' ? l.number : r.kind === 'word' ? l.word : r.kind === 'key' ? l.ink : l.muted)
    p.text(shownText(r), vx, my, 12, fill, { mono: true, bold: r.kind === 'word' && r.text !== 'null' })
    if (r.link) knob(p, c, i, l, hue, s)
  })
}
/** The round button where a line leaves: it folds and opens. */
export function knobAt(c: Card, row: number, at: { x: number; y: number }): { x: number; y: number; w: number; h: number; text: string } {
  const link = c.rows[row].link!, text = link.open ? '–' : link.items.length > 1 ? `${link.items.length > 9999 ? `${Math.round(link.items.length / 1000)}k` : link.items.length}` : '+', w = Math.max(18, text.length * 7 + 10)
  return { x: at.x + c.w - 9, y: at.y + rowMiddle(row) - 9, w, h: 18, text }
}
function knob(p: Pen, c: Card, row: number, l: Look, hue: Look['hues'][number], s: Shown) {
  const k = knobAt(c, row, (s.at ?? home)(c)), open = c.rows[row].link!.open, target = open ? l.hues[(c.rows[row].link!.cards[0]?.hue ?? 0) % l.hues.length] : hue
  p.box(k.x, k.y, k.w, k.h, 9, open ? l.card : target.solid, target.solid, 1.5)
  p.text(k.text, k.x + k.w / 2, k.y + 9, 11, open ? target.ink : target.on, { bold: true, middle: true })
}

export function drawScene(p: Pen, scene: Scene, l: Look, view: { x: number; y: number; w: number; h: number; zoom: number }, s: Shown = {}) {
  const margin = 40 / view.zoom, cards = inView(scene, view.x - margin, view.y - margin, view.w + margin * 2, view.h + margin * 2), seen = new Set(cards), at = s.at
  const drawn = new Set<Edge>()
  const line = (e: Edge) => {
    if (drawn.has(e)) return
    drawn.add(e)
    const [x1, y1, x2, y2] = ends(e, scene.down, at), near = s.near?.has(e.from) && s.near.has(e.to), colour = e.mark && e.mark !== 'inside' ? l.marks[e.mark].edge : l.hues[e.hue % l.hues.length].edge
    const open = !scene.down && e.row >= 0 && e.from.rows[e.row]?.link ? 9 : 0
    p.alpha(s.near && !near ? 0.5 : 1)
    p.curve(x1 + open, y1, x2, y2, scene.down, near && !l.strong ? l.hues[e.hue % l.hues.length].solid : colour, near ? 2.25 : 1.6, e.mark === 'deleted')
    if (view.zoom > 0.3) p.box(x2 - 3.5, y2 - 3.5, 7, 7, 3.5, l.hues[e.hue % l.hues.length].solid)
    if (e.many && view.zoom > 0.3) p.box(x2 - 11, y2 - 3.5, 5, 7, 2, l.hues[e.hue % l.hues.length].solid)
  }
  // Seen from far away, some of the lines say as much as all of them
  const step = cards.length > 6000 ? Math.ceil(cards.length / 6000) : 1
  for (let i = 0; i < cards.length; i += step) for (const e of scene.into.get(cards[i]) ?? []) line(e)
  if (cards.length < 1500) for (const c of cards) { const out = scene.out.get(c) ?? [], every = Math.ceil(out.length / 300); for (let i = 0; i < out.length; i += every) if (!seen.has(out[i].to)) line(out[i]) }
  p.alpha(1)
  for (const c of cards) drawCard(p, c, l, view.zoom, s)
}

export function sceneSvg(scene: Scene, l: Look): string {
  const p = svgPen(), m = 40, w = Math.ceil(scene.w + m * 2), h = Math.ceil(scene.h + m * 2)
  drawScene(p, scene, l, { x: 0, y: 0, w: scene.w, h: scene.h, zoom: 1 })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${w} ${h}" width="${w}" height="${h}"><style>.s{font-family:Inter,system-ui,sans-serif}.m{font-family:'JetBrains Mono',ui-monospace,monospace;white-space:pre}.b{font-weight:600}</style><rect x="${-m}" y="${-m}" width="${w}" height="${h}" fill="${l.paper}"/>${p.parts.join('')}</svg>\n`
}
