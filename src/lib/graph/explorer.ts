/** A tree of cards that opens and folds. The page and the canvas both follow `now`. */
import { changes, closeAll, fill, Hues, makeCard, openAgain, openUntil, PAGE, reveal, wayOf, type Card, type Link, type Source, type Way } from './model'
import { layoutTree, type Scene } from './scene'

export interface Now { scene: Scene; selected: Card | null; row: number; keep?: Card | null; before?: Map<Card, { x: number; y: number }>; start?: boolean; show?: boolean }
/** "Open all" stops here: past this, no screen could show it. */
export const MOST_CARDS = 20_000
const FIRST = 260

export class Explorer {
  readonly root: Card
  readonly source: Source
  readonly hues = new Hues()
  now: Now
  down: boolean
  private listeners = new Set<() => void>()
  constructor(source: Source, name: string, { down = false, last = null as Explorer | null, changed = false } = {}) {
    this.source = source; this.down = down
    this.root = makeCard(source, name, this.hues, { parent: null, via: null, index: 0 })
    const same = !!last && openAgain(last.root, this.root, this.hues)
    if (changed) { openUntil(this.root, this.hues, 400, (l) => l.items.some((x) => x.mark === 'inside' || x.mark === 'changed') || (l.items.length < 12 && l.items.some((x) => x.mark))); this.openMarked() } else if (!same) openUntil(this.root, this.hues, FIRST)
    this.now = { scene: layoutTree(this.root, down), selected: null, row: -1, start: !same }
    if (same && last.now.selected) { const at = reveal(this.root, last.way(), this.hues); this.now = { scene: layoutTree(this.root, down), selected: at.card, row: at.row } }
  }
  /** Long lists open as far as their first changes. */
  private openMarked() { for (const w of changes(this.source).slice(0, 60)) reveal(this.root, w, this.hues) }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l) } }
  get = () => this.now
  private set(now: Now) { this.now = now; this.listeners.forEach((l) => l()) }
  private change(keep: Card, run: () => void, next: Partial<Now> = {}) {
    const before = new Map(this.now.scene.cards.map((c) => [c, { x: c.x, y: c.y }]))
    run()
    const scene = layoutTree(this.root, this.down), { selected, row } = { ...this.now, ...next }, seen = !selected || scene.cards.includes(selected)
    this.set({ scene, before, keep, selected: seen ? selected : null, row: seen ? row : -1, ...next })
  }
  toggle(card: Card, row: number) { const l = card.rows[row]?.link; if (l) this.change(card, () => { l.open = !l.open; if (l.open) fill(card, l, this.hues); else l.shown = Math.max(PAGE, Math.min(l.shown, 100)) }) }
  more(card: Card) { const l = card.more as Link; this.change(card.parent!, () => { l.shown += 100; fill(card.parent!, l, this.hues) }) }
  pick(card: Card | null, row = -1) { if (card !== this.now.selected || row !== this.now.row) this.set({ scene: this.now.scene, selected: card, row }) }
  goTo(way: Way) {
    const before = new Map(this.now.scene.cards.map((c) => [c, { x: c.x, y: c.y }]))
    const at = reveal(this.root, way, this.hues)
    this.set({ scene: layoutTree(this.root, this.down), before, keep: at.card, selected: at.card, row: at.row, show: true })
  }
  openAll() { let n = 0; this.change(this.root, () => { n = openUntil(this.root, this.hues, MOST_CARDS) }, { start: true }); return n }
  foldAll() { this.change(this.root, () => closeAll(this.root), { start: true, selected: null, row: -1 }) }
  turn(down: boolean) { if (down !== this.down) this.change(this.root, () => { this.down = down }, { start: true }) }
  way(card = this.now.selected, row = this.now.row): Way {
    if (!card) return []
    const w = wayOf(card), r = card.rows[row]
    return !r || r.kind === 'more' || r.node === card.source ? w : [...w, card.source?.type === 'array' ? Number(r.key) : r.key]
  }
}
