import { encode } from 'uqr'
import { Problem } from './problem'

export const LEVELS = [['L', 'Low (7%)'], ['M', 'Medium (15%)'], ['Q', 'High (25%)'], ['H', 'Highest (30%)']] as const
export type Level = (typeof LEVELS)[number][0]

/** True is a dark square. The quiet edge around it isn't included. */
export function qr(text: string, ecc: Level): boolean[][] {
  try { return encode(text, { ecc, border: 0, boostEcc: false }).data } catch { throw new Problem(`This is too long for a QR code. ${ecc === 'L' ? 'Shorten it.' : 'Shorten it, or choose a lower damage protection.'}`) }
}
const path = (m: boolean[][], edge: number) => m.map((row, y) => row.map((on, x) => (on && !row[x - 1] ? `M${x + edge} ${y + edge}h${(row.indexOf(false, x) < 0 ? row.length : row.indexOf(false, x)) - x}v1H${x + edge}z` : '')).join('')).join('')
export function qrSvg(m: boolean[][], { dark = '#000000', light = '#FFFFFF', edge = 4 } = {}): string {
  const n = m.length + edge * 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="${light}" d="M0 0h${n}v${n}H0z"/><path fill="${dark}" d="${path(m, edge)}"/></svg>\n`
}
const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1')
/** What phones read to join a network. */
export function wifi({ name, password, kind, hidden }: { name: string; password: string; kind: 'WPA' | 'WEP' | 'nopass'; hidden: boolean }): string {
  return `WIFI:T:${kind};S:${esc(name)};${kind === 'nopass' ? '' : `P:${esc(password)};`}${hidden ? 'H:true;' : ''};`
}
