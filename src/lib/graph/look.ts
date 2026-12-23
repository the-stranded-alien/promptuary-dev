/** The colours of a graph, taken from the page's theme. */
import type { Look } from './paint'

export const LOOKS = [['soft', 'Soft'], ['vivid', 'Vivid'], ['plain', 'Plain']] as const
export type LookName = (typeof LOOKS)[number][0]

export function readLook(name: LookName, dark: boolean, strong: boolean): Look {
  const probe = document.createElement('span'), g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
  probe.hidden = true
  document.body.append(probe)
  // One pixel gives the real colour of any CSS, mixed onto what lies behind it
  const real = (css: string, behind = '') => {
    g.clearRect(0, 0, 1, 1)
    for (const c of [behind, css]) if (c) { probe.style.color = c; g.fillStyle = getComputedStyle(probe).color; g.fillRect(0, 0, 1, 1) }
    const [r, v, b, a] = g.getImageData(0, 0, 1, 1).data, hex = (n: number) => n.toString(16).padStart(2, '0')
    return `#${hex(r)}${hex(v)}${hex(b)}${a === 255 ? '' : hex(a)}`
  }
  const surface = 'var(--surface)', mix = (c: string, n: number, on = surface) => real(`color-mix(in oklab, ${c} ${n}%, ${on})`)
  const light = (hex: string) => { const [r, v, b] = [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * v + 0.0722 * b }
  const hues = ['teal', 'violet', 'amber', 'magenta', 'coral'].map((h) => {
    const base = `var(--pr-${h})`, inkCss = `var(--pr-${h}-ink)`, solid = strong ? real(inkCss) : mix(base, 86), on = light(solid) > 0.2 ? '#13111F' : '#FFFFFF', ink = real(inkCss)
    if (name === 'plain' || strong) return { ink: real('var(--text-1)'), title: real('var(--text-1)'), note: real('var(--text-3)'), fill: real('var(--surface-3)'), edge: real('var(--border-strong)'), solid: strong ? real('var(--text-1)') : real('var(--text-4)'), on: real(surface) }
    if (name === 'vivid') return { ink, title: on, note: on, fill: solid, edge: mix(base, dark ? 70 : 60), solid, on }
    return { ink, title: ink, note: real('var(--text-3)'), fill: mix(base, dark ? 16 : 11), edge: mix(base, dark ? 48 : 40), solid, on }
  })
  const mark = (c: string, inkCss: string) => ({ ink: real(inkCss), fill: mix(c, dark ? 22 : 15), edge: strong ? real(inkCss) : mix(c, 80) })
  const look: Look = {
    paper: real('var(--bg-app)'), dots: strong ? real('var(--bg-app)') : mix('var(--border-strong)', dark ? 55 : 60, 'var(--bg-app)'), card: real(surface), line: real('var(--border-strong)'), soft: real('var(--border-light)'),
    ink: real('var(--text-1)'), muted: real('var(--text-3)'), faint: real('var(--text-4)'), accent: real('var(--accent)'), hues, shade: dark ? '#00000038' : '#2a1f5c0d', strong,
    string: real('var(--pr-amber-ink)'), number: real('var(--pr-violet-ink)'), word: real('var(--pr-magenta-ink)'),
    marks: { added: mark('var(--pr-teal)', 'var(--success)'), deleted: mark('var(--pr-coral)', 'var(--danger)'), changed: mark('var(--pr-amber)', 'var(--warning)') },
  }
  probe.remove()
  return look
}
