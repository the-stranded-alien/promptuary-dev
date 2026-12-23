/** A graph on a canvas, with its controls. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import * as I from '@/icons'
import { useApp } from '@/context/App'
import { downloadBlob } from '@/lib/files'
import { readLook, LOOKS, type LookName } from '@/lib/graph/look'
import { children, type Card } from '@/lib/graph/model'
import { canvasPen, drawScene, sceneSvg } from '@/lib/graph/paint'
import type { Now } from '@/lib/graph/explorer'
import type { Scene } from '@/lib/graph/scene'
import { Stage, step, type StageEvents } from '@/lib/graph/stage'
import { useSaved } from '@/lib/store'
import { Choice } from './kit'
import { IconButton } from './ui'

const around = (c: Card | null, s: Scene) => {
  if (!c) return null
  const near = new Set<Card>([c, ...children(c)])
  for (let p = c.parent; p; p = p.parent) near.add(p)
  for (const e of s.into.get(c) ?? []) near.add(e.from)
  for (const e of s.out.get(c) ?? []) near.add(e.to)
  return near
}
const describe = (c: Card, row: number) => (c.more ? `${c.title}, ${c.note}` : c.rows[row] ? `${c.title}: ${c.rows[row].key || 'item'}, ${c.rows[row].text}` : `${c.title}${c.note ? `, ${c.note}` : ''}. ${c.rows.slice(0, 6).map((r) => `${r.key} ${r.text}`).join(', ')}`)

export function GraphView({ now, name, file, onPick, onToggle, onMore, onEdit, movable, children: inside, tools }: {
  now: Now; name: string; file: string; movable?: boolean; children?: ReactNode; tools?: ReactNode
  onPick: (card: Card | null, row: number) => void; onToggle?: (card: Card, row: number) => void; onMore?: (card: Card) => void; onEdit?: (card: Card, row: number) => void
}) {
  const { dark, highContrast, toast } = useApp()
  const [savedLook, setLook] = useSaved<string>('graph-look', 'soft')
  const look = (LOOKS.some(([v]) => v === savedLook) ? savedLook : 'soft') as LookName
  const canvas = useRef<HTMLCanvasElement>(null), mini = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), given = useRef<Scene | null>(null)
  const events = useRef<StageEvents>(null)
  const [zoom, setZoom] = useState(1)
  const [big, setBig] = useState(false)
  const [menu, setMenu] = useState(false)
  const help = useId()
  useEffect(() => { events.current = { pick: onPick, toggle: (c, r) => onToggle?.(c, r), more: (c) => onMore?.(c), edit: onEdit, zoomed: (z) => setZoom(Math.round(z * 100) / 100) } })
  useEffect(() => {
    const s = stage.current = new Stage(canvas.current!, mini.current!, { pick: (c, r) => events.current!.pick(c, r), toggle: (c, r) => events.current!.toggle(c, r), more: (c) => events.current!.more(c), edit: (c, r) => events.current!.edit?.(c, r), zoomed: (z) => events.current!.zoomed(z) }, movable)
    return () => { s.destroy(); stage.current = null; given.current = null }
  }, [movable])
  useEffect(() => { stage.current!.setLook(readLook(look, dark, highContrast)) }, [look, dark, highContrast, movable])
  useEffect(() => {
    const s = stage.current!, first = !given.current
    if (given.current !== now.scene) { given.current = now.scene; s.setScene(now.scene, { keep: now.keep, start: now.start || first }, now.before) }
    s.setShown({ selected: now.selected, row: now.row, near: around(now.selected, now.scene) })
    if (now.show && now.selected) s.show(now.selected, now.row, false)
  }, [now, movable])
  useEffect(() => {
    if (!big) return
    const leave = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) setBig(false) }
    window.addEventListener('keydown', leave)
    document.documentElement.classList.add('is-still')
    return () => { window.removeEventListener('keydown', leave); document.documentElement.classList.remove('is-still') }
  }, [big])
  useEffect(() => {
    if (!menu) return
    wrap.current?.querySelector<HTMLElement>('.graph-save [role=menuitem]')?.focus()
    const away = (e: Event) => { if (!(e.target as Element).closest?.('.graph-save')) setMenu(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [menu])

  const onKey = (e: KeyboardEvent) => {
    const s = stage.current!, scene = s.scene
    if (!scene || e.metaKey || e.ctrlKey || e.altKey) return
    const c = now.selected, go = (to: Card | null, row = -1) => { if (to) { onPick(to, row); s.show(to, row, false) } }
    const take = () => e.preventDefault()
    if (e.key === '+' || e.key === '=') { take(); s.zoomBy(1.25) } else if (e.key === '-') { take(); s.zoomBy(0.8) } else if (e.key === '0' || e.key === 'f') { take(); s.fit() }
    else if (e.key.startsWith('Arrow')) {
      take()
      if (!c) { go(scene.cards[0]); return }
      const [into, out] = scene.down ? ['ArrowDown', 'ArrowUp'] : ['ArrowRight', 'ArrowLeft']
      if (!movable && e.key === into && !children(c).length) { const l = c.links[0]; if (l) onToggle?.(c, l.row); return }
      go(!movable && e.key === out ? c.parent : !movable && e.key === into ? children(c)[0] : step(scene, c, e.key as 'ArrowUp'))
    } else if ((e.key === 'j' || e.key === 'k') && c) { take(); const n = Math.min(c.rows.length - 1, Math.max(-1, now.row + (e.key === 'j' ? 1 : -1))); go(c, n) }
    else if ((e.key === 'Enter' || e.key === ' ') && c) { take(); if (c.more) onMore?.(c); else if (c.rows[now.row]?.link) onToggle?.(c, now.row); else if (now.row >= 0 && onEdit) onEdit(c, now.row); else if (c.links[0]) onToggle?.(c, c.links[0].row) }
    else if (e.key === 'Escape' && c) { e.stopPropagation(); onPick(null, -1) }
  }
  const save = (as: 'svg' | 'png') => {
    setMenu(false)
    const scene = stage.current?.scene
    if (!scene) return
    const l = readLook(look, dark, highContrast), w = scene.w + 80, h = scene.h + 80
    if (as === 'svg') { downloadBlob(new Blob([sceneSvg(scene, l)], { type: 'image/svg+xml' }), `${file}.svg`); return }
    // Browsers refuse canvases past about these sizes
    const k = Math.min(2, 16000 / w, 16000 / h, Math.sqrt(120e6 / (w * h))), c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * k), height: Math.ceil(h * k) }), g = c.getContext('2d')!
    g.fillStyle = l.paper; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 40 * k, 40 * k)
    drawScene(canvasPen(g), scene, l, { x: -40, y: -40, w, h, zoom: Math.max(k, 0.35) })
    c.toBlob((b) => { if (b) downloadBlob(b, `${file}.png`); else toast('This is too large for a PNG. Download it as SVG.', { tone: 'danger' }) }, 'image/png')
    if (k < 0.6) toast('This graph is so large that the PNG is small to read. SVG stays sharp.')
  }
  const counts = useMemo(() => now.scene.cards.length, [now.scene])
  return (
    <div ref={wrap} className={`graph${big ? ' is-big' : ''}`}>
      <canvas ref={canvas} className="graph-canvas" tabIndex={0} role="application" aria-roledescription="graph" aria-label={`${name}, ${counts.toLocaleString('en-GB')} cards`} aria-describedby={help} onKeyDown={onKey} />
      <p id={help} className="sr-only">Arrow keys move between cards. J and K move through a card’s lines. Enter opens or folds. Plus and minus zoom, and F shows everything.</p>
      <p className="sr-only" role="status">{now.selected ? describe(now.selected, now.row) : ''}</p>
      <div className="graph-top">{tools}
        <div className="graph-look"><Choice label="Look" value={look} options={LOOKS} onChange={setLook} /></div>
        <div className="menu-wrap graph-save" onKeyDown={(e) => {
          if (!menu) return
          const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]')]
          if (e.key === 'Escape') { e.stopPropagation(); setMenu(false); e.currentTarget.querySelector('button')?.focus() } else if (e.key === 'Tab') setMenu(false)
          else if (e.key.startsWith('Arrow')) { e.preventDefault(); all[(all.indexOf(document.activeElement as HTMLElement) + 1) % all.length].focus() }
        }}>
          <IconButton label="Download picture" icon={I.Download} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} />
          {menu && <div className="menu" role="menu" aria-label="Download picture"><button type="button" role="menuitem" className="menu-item" onClick={() => save('png')}><I.Picture size={16} />PNG picture</button><button type="button" role="menuitem" className="menu-item" onClick={() => save('svg')}><I.Code size={16} />SVG, sharp at any size</button></div>}
        </div>
        <IconButton label={big ? 'Leave full window' : 'Full window'} icon={big ? I.Shrink : I.Expand} onClick={() => setBig(!big)} />
      </div>
      <div className="graph-zoom" role="group" aria-label="Zoom">
        <IconButton label="Zoom out" icon={I.Minus} onClick={() => stage.current?.zoomBy(0.8)} />
        <span className="mono">{Math.round(zoom * 100)}%</span>
        <IconButton label="Zoom in" icon={I.Plus} onClick={() => stage.current?.zoomBy(1.25)} />
        <IconButton label="Show everything" icon={I.Fit} onClick={() => stage.current?.fit()} />
      </div>
      <canvas ref={mini} className="graph-map" aria-hidden="true" />
      {inside}
    </div>
  )
}
