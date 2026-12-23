/** The canvas: draws only what's in view, moves, zooms, and says what was pressed. */
import type { Card } from './model'
import { canvasPen, drawScene, knobAt, type Look, type Shown } from './paint'
import { cardAt, finish, HEAD, LINE, rowMiddle, type Scene } from './scene'

export interface StageEvents { pick: (card: Card | null, row: number) => void; toggle: (card: Card, row: number) => void; more: (card: Card) => void; edit?: (card: Card, row: number) => void; zoomed: (zoom: number) => void }
const LEAST = 0.02, MOST = 3
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export class Stage {
  scene: Scene | null = null
  zoom = 1
  private x = 0
  private y = 0
  private w = 0
  private h = 0
  private look: Look | null = null
  private shown: Shown = {}
  private frame = 0
  private flight = 0
  private from: Map<Card, { x: number; y: number }> | null = null
  private part = 1
  private map: HTMLCanvasElement | null = null
  private off: (() => void)[] = []
  private canvas: HTMLCanvasElement
  private mini: HTMLCanvasElement
  private on: StageEvents
  private movable: boolean
  constructor(canvas: HTMLCanvasElement, mini: HTMLCanvasElement, on: StageEvents, movable = false) {
    this.canvas = canvas; this.mini = mini; this.on = on; this.movable = movable
    const size = new ResizeObserver(() => this.resize())
    size.observe(canvas)
    this.off.push(() => size.disconnect())
    void Promise.all([document.fonts.load('600 13px "Inter Variable"'), document.fonts.load('450 12px "JetBrains Mono Variable"')]).then(() => this.draw())
    this.listen()
    this.resize()
  }
  destroy() { cancelAnimationFrame(this.frame); cancelAnimationFrame(this.flight); this.off.forEach((f) => f()) }

  setLook(l: Look) { this.look = l; this.map = null; this.draw() }
  setShown(s: Shown) { this.shown = { ...s, hover: this.shown.hover }; this.draw() }
  /** A new arrangement. `keep` stays where it is on the screen, and the rest moves around it. */
  setScene(next: Scene, { keep, start }: { keep?: Card | null; start?: boolean } = {}, before?: Map<Card, { x: number; y: number }>) {
    const old = keep && before?.get(keep)
    this.scene = next; this.map = null; this.from = null
    if (start) this.begin()
    else if (keep && old) {
      this.x += keep.x - old.x; this.y += keep.y - old.y
      if (!calm() && next.cards.length < 3000) {
        const dx = keep.x - old.x, dy = keep.y - old.y, from = new Map<Card, { x: number; y: number }>()
        for (const c of next.cards) { const was = before!.get(c), p = c.parent; from.set(c, was ? { x: was.x + dx, y: was.y + dy } : p ? { x: (from.get(p) ?? p).x + (next.down ? 0 : p.w * 0.6), y: (from.get(p) ?? p).y + (next.down ? p.h * 0.6 : 0) } : c) }
        this.from = from
        this.run(260, (t) => { this.part = t; if (t === 1) this.from = null })
      }
    }
    this.draw()
  }
  private run(ms: number, step: (t: number) => void) {
    cancelAnimationFrame(this.flight)
    if (calm()) { step(1); this.draw(); return }
    const start = performance.now(), go = (now: number) => { const t = Math.min(1, Math.max(0, (now - start) / ms)); step(1 - (1 - t) ** 3); this.draw(); if (t < 1) this.flight = requestAnimationFrame(go) }
    this.flight = requestAnimationFrame(go)
  }
  private at = (c: Card) => { const f = this.from?.get(c); return f ? { x: f.x + (c.x - f.x) * this.part, y: f.y + (c.y - f.y) * this.part } : c }

  /** All of it if that can be read, or else the start of it. */
  begin() {
    const s = this.scene
    if (!s || !this.w) return
    const zoom = Math.min((this.w - 48) / s.w, (this.h - 48) / s.h, 1.1)
    // Diagrams of a schema are few cards with no first one, so all of it is a better start
    if (zoom >= (this.movable ? 0.3 : 0.55)) { this.fit(false); return }
    if (this.movable) { this.go(s.w / 2, s.h / 2, 0.55, false); return }
    const c = s.cards[0]
    this.zoom = Math.min(1, Math.max(0.7, this.w / 900))
    if (s.down) { this.x = c.x + c.w / 2 - this.w / 2 / this.zoom; this.y = c.y - 32 / this.zoom } else { this.x = c.x - 32 / this.zoom; this.y = c.y + Math.min(c.h, this.h / this.zoom) / 2 - this.h / 2 / this.zoom }
    this.on.zoomed(this.zoom); this.draw()
  }
  fit(fly = true) {
    const s = this.scene
    if (!s || !this.w) return
    const zoom = Math.max(LEAST, Math.min((this.w - 48) / s.w, (this.h - 48) / s.h, 1.1))
    this.go(s.w / 2, s.h / 2, zoom, fly)
  }
  private go(cx: number, cy: number, zoom: number, fly = true) {
    const a = { x: this.x + this.w / 2 / this.zoom, y: this.y + this.h / 2 / this.zoom, z: this.zoom }
    const to = (t: number) => { this.zoom = a.z * (zoom / a.z) ** t; this.x = a.x + (cx - a.x) * t - this.w / 2 / this.zoom; this.y = a.y + (cy - a.y) * t - this.h / 2 / this.zoom; this.on.zoomed(this.zoom) }
    this.from = null
    if (fly) this.run(320, to); else { to(1); this.draw() }
  }
  zoomBy(f: number, px = this.w / 2, py = this.h / 2) {
    const zoom = Math.min(MOST, Math.max(LEAST, this.zoom * f))
    this.x += px / this.zoom - px / zoom; this.y += py / this.zoom - py / zoom
    this.zoom = zoom; this.on.zoomed(zoom); this.draw()
  }
  /** Brings a card (or one row of it) to the middle, close enough to read. */
  show(c: Card, row = -1, always = true) {
    const z = Math.max(this.zoom, 0.75), y = row >= 0 ? c.y + rowMiddle(row) : c.y + Math.min(c.h, this.h / z) / 2
    if (!always && this.zoom >= 0.5 && c.x >= this.x && c.x + c.w <= this.x + this.w / this.zoom && y - 20 >= this.y && y + 20 <= this.y + this.h / this.zoom) return
    this.go(c.x + c.w / 2, y, z)
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect(), d = devicePixelRatio || 1, first = !this.w
    if (!r.width || !r.height) return
    if (!first) { this.x += (this.w - r.width) / 2 / this.zoom; this.y += (this.h - r.height) / 2 / this.zoom }
    this.w = r.width; this.h = r.height
    this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d)
    if (first) this.begin()
    this.paint()
  }
  draw() { this.frame ||= requestAnimationFrame(() => { this.frame = 0; this.paint() }) }
  private paint() {
    const g = this.canvas.getContext('2d'), l = this.look, d = devicePixelRatio || 1
    if (!g || !l || !this.w) return
    g.setTransform(d, 0, 0, d, 0, 0)
    g.fillStyle = l.paper; g.fillRect(0, 0, this.w, this.h)
    const gap = 24 * this.zoom
    if (gap > 11) {
      g.fillStyle = l.dots
      const size = Math.min(2, 1.5 * Math.max(0.8, this.zoom)), ox = -((this.x * this.zoom) % gap), oy = -((this.y * this.zoom) % gap)
      for (let x = ox; x < this.w; x += gap) for (let y = oy; y < this.h; y += gap) g.fillRect(x, y, size, size)
    }
    if (!this.scene) return
    g.setTransform(d * this.zoom, 0, 0, d * this.zoom, -this.x * this.zoom * d, -this.y * this.zoom * d)
    drawScene(canvasPen(g), this.scene, l, { x: this.x, y: this.y, w: this.w / this.zoom, h: this.h / this.zoom, zoom: this.zoom }, { ...this.shown, at: this.from ? this.at : undefined })
    this.paintMap(l, d)
  }

  // ---------------------------------------------------------------- the small map
  private mapFit() { const s = this.scene!, w = this.mini.clientWidth, h = this.mini.clientHeight, k = Math.min((w - 12) / s.w, (h - 12) / s.h); return { k, ox: (w - s.w * k) / 2, oy: (h - s.h * k) / 2, w, h } }
  private paintMap(l: Look, d: number) {
    const s = this.scene!, all = s.w * this.zoom <= this.w && s.h * this.zoom <= this.h && this.x <= 0 && this.y <= 0 && this.x + this.w / this.zoom >= s.w && this.y + this.h / this.zoom >= s.h
    this.mini.style.visibility = all ? 'hidden' : 'visible'
    if (all) return
    const { k, ox, oy, w, h } = this.mapFit()
    if (!w) return
    if (!this.map) {
      this.map = Object.assign(document.createElement('canvas'), { width: w * d, height: h * d })
      const m = this.map.getContext('2d')!
      m.scale(d, d)
      // Thousands of cards on so few dots: some of them draw the same picture
      const step = Math.ceil(s.cards.length / 20_000)
      for (let i = 0; i < s.cards.length; i += step) { const c = s.cards[i]; m.fillStyle = c.mark && c.mark !== 'inside' ? l.marks[c.mark].edge : l.hues[c.hue % l.hues.length].solid; m.fillRect(ox + c.x * k, oy + c.y * k, Math.max(1.2, c.w * k), Math.max(1, c.h * k)) }
    }
    const g = this.mini.getContext('2d')!
    if (this.mini.width !== Math.round(w * d)) { this.mini.width = Math.round(w * d); this.mini.height = Math.round(h * d) }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(this.map, 0, 0, w, h)
    const x = Math.max(1, ox + this.x * k), y = Math.max(1, oy + this.y * k), r = Math.min(w - 1, ox + (this.x + this.w / this.zoom) * k), b = Math.min(h - 1, oy + (this.y + this.h / this.zoom) * k)
    g.strokeStyle = l.accent; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, Math.max(4, r - x), Math.max(4, b - y), 3); g.stroke()
  }

  // ---------------------------------------------------------------- mouse, pen and fingers
  private hit(px: number, py: number): { card: Card; row: number; knob: boolean } | null {
    const s = this.scene, x = this.x + px / this.zoom, y = this.y + py / this.zoom
    if (!s) return null
    // Knobs stand out over the edge of their card
    for (const back of [0, 18, 34]) {
      const c = cardAt(s, x - back, y)
      if (!c) continue
      const row = c.more ? -1 : Math.floor((y - c.y - HEAD - 4) / LINE), link = c.rows[row]?.link
      if (link && this.zoom > 0.3) { const k = knobAt(c, row, c); if (x >= k.x - 3 && x <= k.x + k.w + 3) return { card: c, row, knob: true } }
      if (!back) return { card: c, row: c.rows[row] && y > c.y + HEAD ? row : -1, knob: false }
    }
    return null
  }
  private listen() {
    const c = this.canvas, down = new Map<number, { x: number; y: number }>()
    let moved = 0, dragging: Card | null = null, wide = 0, lastTap = { t: 0, x: 0, y: 0 }
    const place = (e: PointerEvent | WheelEvent | MouseEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const add = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { el.addEventListener(type, f as EventListener, o); this.off.push(() => el.removeEventListener(type, f as EventListener, o)) }
    const spread = () => { const [a, b] = [...down.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    add(c, 'pointerdown', (e) => {
      if (e.button > 1) return
      cancelAnimationFrame(this.flight); this.from = null
      const p = place(e)
      down.set(e.pointerId, p); c.setPointerCapture(e.pointerId)
      if (down.size === 1) { moved = 0; dragging = this.movable ? this.hit(p.x, p.y)?.card ?? null : null } else { dragging = null; wide = spread(); moved = 99 }
    })
    add(c, 'pointermove', (e) => {
      const p = place(e), was = down.get(e.pointerId)
      if (!was) { const h = this.hit(p.x, p.y); c.style.cursor = h ? 'pointer' : 'grab'; return }
      const dx = p.x - was.x, dy = p.y - was.y
      moved += Math.abs(dx) + Math.abs(dy)
      down.set(e.pointerId, p)
      if (down.size === 2) { const now = spread(), [a, b] = [...down.values()]; this.x -= dx / 2 / this.zoom; this.y -= dy / 2 / this.zoom; this.zoomBy(now / (wide || now), (a.x + b.x) / 2, (a.y + b.y) / 2); wide = now; return }
      if (moved < 4) return
      if (dragging) { dragging.x += dx / this.zoom; dragging.y += dy / this.zoom; const s = this.scene!; this.scene = finish(s.cards, s.edges, s.down); this.map = null } else { this.x -= dx / this.zoom; this.y -= dy / this.zoom; c.style.cursor = 'grabbing' }
      this.draw()
    })
    const up = (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return
      c.style.cursor = 'grab'
      if (dragging && moved >= 4) this.settle()
      dragging = null
      if (moved >= 4 || e.type === 'pointercancel') return
      const p = place(e), h = this.hit(p.x, p.y), twice = e.timeStamp - lastTap.t < 350 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 8
      lastTap = { t: twice ? 0 : e.timeStamp, ...p }
      if (h?.card.more) this.on.more(h.card)
      else if (h?.knob) this.on.toggle(h.card, h.row)
      else if (h && twice && this.on.edit) this.on.edit(h.card, h.row)
      else if (!h && twice) this.zoomBy(1.6, p.x, p.y)
      else this.on.pick(h?.card ?? null, h?.row ?? -1)
    }
    add(c, 'pointerup', up); add(c, 'pointercancel', up)
    add(c, 'wheel', (e) => {
      e.preventDefault()
      cancelAnimationFrame(this.flight); this.from = null
      const p = place(e), unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? this.h : 1, dx = e.deltaX * unit, dy = e.deltaY * unit
      // A mouse wheel turns in big steps and zooms. Two fingers on a trackpad move, and a pinch zooms.
      const wheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 80 && Number.isInteger(e.deltaY))
      if (e.ctrlKey || e.metaKey || (wheel && !e.shiftKey)) this.zoomBy(Math.exp(-dy * (e.ctrlKey && !wheel ? 0.012 : 0.0018)), p.x, p.y)
      else { this.x += (e.shiftKey && !dx ? dy : dx) / this.zoom; this.y += (e.shiftKey && !dx ? 0 : dy) / this.zoom; this.draw() }
    }, { passive: false })
    const jump = (e: PointerEvent) => { if (!(e.buttons & 1) || !this.scene) return; const r = this.mini.getBoundingClientRect(), { k, ox, oy } = this.mapFit(); this.x = (e.clientX - r.left - ox) / k - this.w / 2 / this.zoom; this.y = (e.clientY - r.top - oy) / k - this.h / 2 / this.zoom; this.draw() }
    add(this.mini, 'pointerdown', (e) => { cancelAnimationFrame(this.flight); this.from = null; this.mini.setPointerCapture(e.pointerId); jump(e) })
    add(this.mini, 'pointermove', jump)
  }
  /** After moving cards, the corner of the drawing is the topmost and leftmost card again. */
  private settle() {
    const s = this.scene!, x = Math.min(...s.cards.map((c) => c.x)), y = Math.min(...s.cards.map((c) => c.y))
    for (const c of s.cards) { c.x -= x; c.y -= y }
    this.x -= x; this.y -= y; this.scene = finish(s.cards, s.edges, s.down); this.map = null; this.draw()
  }
}

/** The next card in a direction, for the arrow keys. */
export function step(s: Scene, from: Card, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): Card | null {
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2
  let best: Card | null = null, least = Infinity
  for (const c of s.cards) {
    if (c === from) continue
    const dx = c.x + c.w / 2 - cx, dy = c.y + c.h / 2 - cy, along = key === 'ArrowLeft' ? -dx : key === 'ArrowRight' ? dx : key === 'ArrowUp' ? -dy : dy, across = Math.abs(key === 'ArrowLeft' || key === 'ArrowRight' ? dy : dx)
    if (along <= 1) continue
    const cost = along + across * 3
    if (cost < least) { least = cost; best = c }
  }
  return best
}
