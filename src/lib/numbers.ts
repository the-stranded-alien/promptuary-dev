/** Whole numbers of any length in any base, data sizes, and file permissions. */
import { Problem } from './problem'

export function readNumber(text: string, base: number): bigint {
  let s = text.trim().replace(/[_\s,]/g, '').toLowerCase()
  const minus = s.startsWith('-')
  s = s.replace(/^[+-]/, '')
  const mark = ({ '0x': 16, '0b': 2, '0o': 8 } as Record<string, number>)[s.slice(0, 2)]
  // 0b1 is also a number in base 16
  if (mark && (mark === base || base === 10 || (mark === 16 && base !== 36))) { base = mark; s = s.slice(2) }
  if (!s) throw new Problem('Type a number.')
  if (/^\d*\.\d+$/.test(s)) throw new Problem('Only whole numbers work here.')
  let n = 0n
  const b = BigInt(base)
  for (const c of s) {
    const d = parseInt(c, 36)
    if (Number.isNaN(d) || d >= base) throw new Problem(`“${c}” isn’t used in base ${base}. ${base <= 10 ? `Its digits are 0 to ${base - 1}.` : `Its digits are 0 to 9 and a to ${(base - 1).toString(36)}.`}`)
    n = n * b + BigInt(d)
  }
  return minus ? -n : n
}
const group = (s: string, size: number, by: string) => s.replace(new RegExp(`(?<=[^-])(?=(?:.{${size}})+$)`, 'g'), by)
export const inBase = (n: bigint, base: number, spaced = false) => { const s = n.toString(base).toUpperCase(), a = s.replace('-', ''); return spaced ? (n < 0n ? '-' : '') + (base === 2 || base === 16 ? group(a.padStart(Math.ceil(a.length / 4) * 4, base === 2 ? '0' : a.length > 4 ? '0' : ''), 4, ' ') : base === 10 ? group(a, 3, ',') : a) : s }
/** How a computer keeps it in so many bits, or null when it doesn't fit. */
export function stored(n: bigint, bits: number): { hex: string; signed: bigint; unsigned: bigint } | null {
  const size = 1n << BigInt(bits)
  if (n >= size || n < -(size >> 1n)) return null
  const u = BigInt.asUintN(bits, n)
  return { hex: `0x${u.toString(16).toUpperCase().padStart(bits / 4, '0')}`, signed: BigInt.asIntN(bits, n), unsigned: u }
}

// ---------------------------------------------------------------- sizes of data
export const UNITS: [string, string, number][] = [['bit', 'Bits', 1 / 8], ['B', 'Bytes', 1], ['kB', 'Kilobytes', 1e3], ['MB', 'Megabytes', 1e6], ['GB', 'Gigabytes', 1e9], ['TB', 'Terabytes', 1e12], ['PB', 'Petabytes', 1e15], ['KiB', 'Kibibytes', 1024], ['MiB', 'Mebibytes', 1024 ** 2], ['GiB', 'Gibibytes', 1024 ** 3], ['TiB', 'Tebibytes', 1024 ** 4], ['PiB', 'Pebibytes', 1024 ** 5]]
/** "1.5 GB" in bytes. KB means 1000, as on a disk; KiB means 1024, as in memory. */
export function readSize(text: string): number {
  const m = /^\s*([\d.,\s]+?)\s*([a-z]*)\s*$/i.exec(text), n = m ? Number(m[1].replace(/[,\s]/g, '')) : NaN
  if (!m || Number.isNaN(n)) throw new Problem('Type a size like 1.5 GB, 512 MiB or 1048576.')
  const u = m[2]
  if (!u || /^bytes?$/i.test(u)) return n
  if (/^bits?$/i.test(u)) return n / 8
  // Mb is megabits, MB is megabytes
  const small = /^([kmgtp])b(it|its|ps)?$/i.exec(u)
  if (small && (u[1] === 'b' && u[0] !== u[0].toLowerCase() || small[2])) return n * 1000 ** ('kmgtp'.indexOf(u[0].toLowerCase()) + 1) / 8
  const letter = /^([kmgtp])(i?)b?$/i.exec(u)
  if (!letter) throw new Problem(`“${u}” isn’t a size. Use B, kB, MB, GB, TB, or KiB, MiB, GiB, TiB.`)
  return n * (letter[2] ? 1024 : 1000) ** ('kmgtp'.indexOf(letter[1].toLowerCase()) + 1)
}
export const tidyNumber = (n: number) => (n !== 0 && (Math.abs(n) < 1e-6 || Math.abs(n) >= 1e21) ? n.toPrecision(6).replace(/\.?0+(?=e)/, '') : n.toLocaleString('en-GB', { maximumFractionDigits: n >= 100 ? 2 : 6 }))
export function duration(seconds: number): string {
  if (!Number.isFinite(seconds)) return ''
  if (seconds < 1) return 'under a second'
  const all: [string, number][] = [['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]
  let left = Math.round(seconds)
  const out: string[] = []
  for (const [name, size] of all) { const n = Math.floor(left / size); left -= n * size; if (n) out.push(`${n.toLocaleString('en-GB')} ${name}${n === 1 ? '' : 's'}`) }
  return out.slice(0, 2).join(' ')
}

// ---------------------------------------------------------------- permissions
const WHO = ['u', 'g', 'o'], BITS: Record<string, number> = { r: 4, w: 2, x: 1 }
/** 755, 0755, rwxr-xr-x, -rwxr-xr-x or u=rwx,go=rx as one number */
export function readMode(text: string): number {
  const s = text.trim()
  if (/^[0-7]{3,4}$/.test(s)) return parseInt(s, 8)
  const l = /^[-dlbcps]?((?:[r-][w-][xsS-]){2}[r-][w-][xtT-])[.@+]?$/.exec(s)
  if (l) return [...l[1]].reduce((m, c, i) => m | (c !== '-' && c !== 'S' && c !== 'T' ? 1 << (8 - i) : 0) | (/[st]/i.test(c) ? { 2: 0o4000, 5: 0o2000, 8: 0o1000 }[i]! : 0), 0)
  const parts = s.split(',')
  if (parts.every((p) => /^[ugoa]*=[rwxst]*$/.test(p))) return parts.reduce((m, p) => {
    const [who, what] = p.split('='), list = !who || who.includes('a') ? WHO : [...who]
    for (const w of list) { m |= [...what].reduce((b, c) => b | (BITS[c] ?? 0), 0) << (6 - 3 * WHO.indexOf(w)); if (what.includes('s') && w !== 'o') m |= w === 'u' ? 0o4000 : 0o2000 }
    return what.includes('t') ? m | 0o1000 : m
  }, 0)
  throw new Problem(/[89]/.test(s) && /^\d+$/.test(s) ? 'Each digit is from 0 to 7.' : 'Type it like 755, rwxr-xr-x or u=rwx,go=rx.')
}
export const octal = (m: number) => m.toString(8).padStart(3, '0')
export const letters = (m: number) => [...'rwxrwxrwx'].map((c, i) => { const on = !!(m & (1 << (8 - i))), special = i === 2 ? m & 0o4000 : i === 5 ? m & 0o2000 : i === 8 ? m & 0o1000 : 0; return special ? (i === 8 ? (on ? 't' : 'T') : on ? 's' : 'S') : on ? c : '-' }).join('')
export function modeWarnings(m: number): string[] {
  const out: string[] = []
  if (m & 0o002 && !(m & 0o1000)) out.push('Everyone on the computer can change it. That’s rarely what you want.')
  if (m & 0o4000 && m & 0o100) out.push('It runs with its owner’s rights, whoever starts it. Only for programs that need that.')
  if ((m & 0o007) > ((m >> 3) & 7)) out.push('Everyone else can do more than the group. That’s probably a mistake.')
  return out
}
