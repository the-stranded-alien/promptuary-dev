/** Reading and writing colours. Channels are 0 to 1, in sRGB. */
import { NAMES } from './colourNames'
import { Problem } from './problem'

export interface Colour { r: number; g: number; b: number; a: number }
type Three = [number, number, number]

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const byte = (n: number) => Math.round(clamp(n) * 255)
const round = (n: number, places: number) => String(Number(n.toFixed(places)) || 0)

function hslToRgb(h: number, s: number, l: number): Three {
  const f = (n: number) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  return [f(0), f(8), f(4)]
}
export function toHsl({ r, g, b }: Colour): Three {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
  if (d < 1e-9) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}

const linear = (c: number) => (Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4)
const gamma = (c: number) => (Math.abs(c) <= 0.0031308 ? c * 12.92 : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055))

export function toOklch({ r, g, b }: Colour): Three {
  const [R, G, B] = [linear(r), linear(g), linear(b)]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const c = Math.hypot(A, B2)
  return c < 0.0004 ? [L, 0, 0] : [L, c, ((Math.atan2(B2, A) * 180) / Math.PI + 360) % 360]
}
function oklchToRgb(L: number, C: number, H: number): Three {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)]
}
const inside = (c: Three) => c.every((x) => x >= -0.0005 && x <= 1.0005)
/** The nearest colour screens can show: same lightness and hue, less strong. */
export function fromOklch(L: number, C: number, H: number, a = 1): Colour & { reduced: boolean } {
  let rgb = oklchToRgb(L, C, H)
  const reduced = !inside(rgb)
  if (reduced) {
    let lo = 0, hi = C
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inside(oklchToRgb(L, mid, H))) lo = mid; else hi = mid }
    rgb = oklchToRgb(L, lo, H)
  }
  return { r: clamp(rgb[0]), g: clamp(rgb[1]), b: clamp(rgb[2]), a, reduced }
}

export function readColour(text: string): Colour & { note?: string } {
  const s = text.trim().toLowerCase().replace(/;$/, '')
  if (!s) throw new Problem('Type a colour, like #21A98D or teal.')
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const name = Object.hasOwn(NAMES, s) ? NAMES[s] : null
  const hex = name ?? /^#?([\da-f]{3,8})$/.exec(s)?.[1]
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex
    const [r, g, b, a = 1] = full.match(/../g)!.map((x) => parseInt(x, 16) / 255)
    return { r, g, b, a }
  }
  const call = /^(rgb|hsl|oklch)a?\(\s*([^)]+?)\s*\)$/.exec(s)
  if (!call) throw new Problem('This isn’t a colour. Try #21A98D, rgb(33 169 141), hsl(168 67% 40%), oklch(0.66 0.12 173) or a name like teal.')
  const v = call[2].split(/[\s,/]+/)
  const bad = () => new Problem(`${call[1]}() needs three numbers, and one more if it’s see-through.`)
  if (v.length < 3 || v.length > 4) throw bad()
  const num = (t: string, whole: number) => { const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|turn|rad)?$/.exec(t); if (t === 'none') return 0; if (!m) throw bad(); const n = Number(m[1]); return m[2] === '%' ? (n / 100) * whole : m[2] === 'turn' ? n * 360 : m[2] === 'rad' ? (n * 180) / Math.PI : n }
  const a = v[3] === undefined ? 1 : clamp(num(v[3], 1))
  if (call[1] === 'rgb') return { r: clamp(num(v[0], 255) / 255), g: clamp(num(v[1], 255) / 255), b: clamp(num(v[2], 255) / 255), a }
  if (call[1] === 'hsl') { const [r, g, b] = hslToRgb(num(v[0], 360), clamp(num(v[1], 100) / 100), clamp(num(v[2], 100) / 100)); return { r: clamp(r), g: clamp(g), b: clamp(b), a } }
  const { reduced, ...c } = fromOklch(clamp(num(v[0], 1)), Math.max(0, num(v[1], 0.4)), num(v[2], 360), a)
  return reduced ? { ...c, note: 'This colour is stronger than most screens can show, so the nearest one is used.' } : c
}

export const toHex = ({ r, g, b, a }: Colour) => `#${[r, g, b, ...(a < 1 ? [a] : [])].map((x) => byte(x).toString(16).padStart(2, '0')).join('').toUpperCase()}`
export function formats(c: Colour): { name: string; value: string }[] {
  const alpha = c.a < 1 ? ` / ${round(c.a, 3)}` : '', [h, s, l] = toHsl(c), [L, C, H] = toOklch(c)
  const name = c.a === 1 ? Object.keys(NAMES).find((n) => NAMES[n] === toHex(c).slice(1).toLowerCase()) : undefined
  return [
    { name: 'HEX', value: toHex(c) },
    { name: 'RGB', value: `rgb(${byte(c.r)} ${byte(c.g)} ${byte(c.b)}${alpha})` },
    { name: 'HSL', value: `hsl(${round(h, 1)} ${round(s * 100, 1)}% ${round(l * 100, 1)}%${alpha})` },
    { name: 'OKLCH', value: `oklch(${round(L, 4)} ${round(C, 4)} ${round(H, 2)}${alpha})` },
    ...(name ? [{ name: 'Name', value: name }] : []),
  ]
}

const luminance = (c: Colour) => 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b)
const over = (top: Colour, under: Colour): Colour => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 })
/** WCAG contrast, 1 to 21. See-through colours are laid over what's behind them, and the background over white. */
export function contrast(text: Colour, background: Colour): number {
  const back = over(background, { r: 1, g: 1, b: 1, a: 1 }), x = luminance(over(text, back)), y = luminance(back)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const STEPS: [number, number][] = [[50, 0.975], [100, 0.94], [200, 0.885], [300, 0.81], [400, 0.72], [500, 0.63], [600, 0.54], [700, 0.46], [800, 0.385], [900, 0.315], [950, 0.23]]
/** Eleven shades from light to dark, as in Tailwind, with even steps to the eye. */
export function shades(c: Colour): { step: number; hex: string }[] {
  const [, C, H] = toOklch(c)
  return STEPS.map(([step, L]) => ({ step, hex: toHex(fromOklch(L, C * Math.min(1, 1.15 - Math.abs(L - 0.6) * 1.6), H)) }))
}
