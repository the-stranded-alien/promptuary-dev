export interface Stop { colour: string; at: number }
export interface Gradient { kind: 'linear' | 'radial' | 'conic'; angle: number; smooth: boolean; stops: Stop[] }
export function gradientCss(g: Gradient, plain = false): string {
  const how = g.smooth && !plain ? ' in oklch' : '', stops = [...g.stops].sort((a, b) => a.at - b.at).map((s) => `${s.colour} ${s.at}%`).join(', ')
  return g.kind === 'linear' ? `linear-gradient(${g.angle}deg${how}, ${stops})` : g.kind === 'radial' ? `radial-gradient(circle${how}, ${stops})` : `conic-gradient(from ${g.angle}deg${how}, ${stops})`
}
export interface Shadow { x: number; y: number; blur: number; spread: number; colour: string; strength: number; inset: boolean }
export function shadowCss(s: Shadow): string {
  const n = parseInt(s.colour.replace('#', '').slice(0, 6), 16)
  return `${s.inset ? 'inset ' : ''}${[s.x, s.y, s.blur, s.spread].map((v) => (v ? `${v}px` : '0')).join(' ')} rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${s.strength}%)`
}
