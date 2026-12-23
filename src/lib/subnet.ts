/** Networks in IPv4 and IPv6. Addresses are big whole numbers. */
import { Problem } from './problem'

export interface Net { v: 4 | 6; address: bigint; prefix: number }
const SIZE = { 4: 32, 6: 128 } as const

function read4(s: string): bigint | null {
  const p = s.split('.')
  if (p.length !== 4 || !p.every((x) => /^\d{1,3}$/.test(x) && Number(x) < 256 && (x === '0' || !x.startsWith('0')))) return null
  return p.reduce((n, x) => n * 256n + BigInt(x), 0n)
}
function read6(text: string): bigint | null {
  let s = text.replace(/%.*$/, '')
  const four = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (four) { const n = read4(four[2]); if (n === null) return null; s = `${four[1]}${(n >> 16n).toString(16)}:${(n & 0xffffn).toString(16)}` }
  const halves = s.split('::')
  if (halves.length > 2) return null
  const [a, b] = halves.map((h) => (h ? h.split(':') : []))
  if (halves.length === 1 ? a.length !== 8 : a.length + b.length > 7) return null
  const all = b ? [...a, ...Array<string>(8 - a.length - b.length).fill('0'), ...b] : a
  return all.every((x) => /^[\da-f]{1,4}$/i.test(x)) ? all.reduce((n, x) => n * 65536n + BigInt(`0x${x}`), 0n) : null
}
const maskPrefix = (n: bigint) => { const b = n.toString(2).padStart(32, '0'); return /^1*0*$/.test(b) ? b.replace(/0/g, '').length : null }

export function readNet(text: string): Net {
  const [ip, rest, more] = text.trim().split(/\s*\/\s*|\s+/)
  if (!ip) throw new Problem('Type an address like 192.168.1.0/24.')
  const v = ip.includes(':') ? 6 : 4, address = v === 6 ? read6(ip) : read4(ip)
  if (address === null || more) throw new Problem(v === 6 ? 'This isn’t an IPv6 address. Try 2001:db8::/32.' : 'This isn’t an IPv4 address: four numbers from 0 to 255, like 192.168.1.0/24.')
  if (rest === undefined) return { v, address, prefix: SIZE[v] }
  let prefix: number | null = /^\d{1,3}$/.test(rest) ? Number(rest) : null
  if (v === 4 && rest.includes('.')) { const m = read4(rest); prefix = m === null ? null : maskPrefix(m); if (prefix === null) throw new Problem(`${rest} isn’t a mask. A mask is like 255.255.255.0.`) }
  if (prefix === null || prefix > SIZE[v]) throw new Problem(`The part after / is a number from 0 to ${SIZE[v]}.`)
  return { v, address, prefix }
}
export function writeIp(n: bigint, v: 4 | 6): string {
  if (v === 4) return [24n, 16n, 8n, 0n].map((s) => (n >> s) & 255n).join('.')
  const p = Array.from({ length: 8 }, (_, i) => ((n >> BigInt(112 - i * 16)) & 0xffffn).toString(16))
  // The longest run of zeros, of two or more, becomes ::
  let best = -1, most = 1
  for (let i = 0; i < 8; i++) { let j = i; while (p[j] === '0') j++; if (j - i > most) { best = i; most = j - i } i = Math.max(i, j - 1) }
  return best < 0 ? p.join(':') : `${p.slice(0, best).join(':')}::${p.slice(best + most).join(':')}`
}
const hostBits = (n: Net) => BigInt(SIZE[n.v] - n.prefix)
export const first = (n: Net) => (n.address >> hostBits(n)) << hostBits(n)
export const last = (n: Net) => first(n) + (1n << hostBits(n)) - 1n
export const contains = (n: Net, x: Net) => n.v === x.v && x.address >= first(n) && x.address <= last(n)

const KINDS4: [string, string][] = [['0.0.0.0/8', 'This network'], ['10.0.0.0/8', 'Private: for use inside your own network'], ['100.64.0.0/10', 'Shared by an internet provider (CGNAT)'], ['127.0.0.0/8', 'This computer (localhost)'], ['169.254.0.0/16', 'Link-local: given when no address was handed out'], ['172.16.0.0/12', 'Private: for use inside your own network'], ['192.0.2.0/24', 'For examples in documents'], ['192.168.0.0/16', 'Private: for use inside your own network'], ['198.18.0.0/15', 'For speed tests'], ['198.51.100.0/24', 'For examples in documents'], ['203.0.113.0/24', 'For examples in documents'], ['224.0.0.0/4', 'Multicast'], ['240.0.0.0/4', 'Reserved']]
const KINDS6: [string, string][] = [['::/128', 'No address'], ['::1/128', 'This computer (localhost)'], ['::ffff:0:0/96', 'An IPv4 address, written as IPv6'], ['64:ff9b::/96', 'IPv4 through NAT64'], ['2001:db8::/32', 'For examples in documents'], ['fc00::/7', 'Private: for use inside your own network'], ['fe80::/10', 'Link-local: works on one network only'], ['ff00::/8', 'Multicast'], ['2000::/3', 'Public']]
export const about = (n: Net) => (n.v === 4 ? KINDS4 : KINDS6).find(([k]) => contains(readNet(k), n))?.[1] ?? (n.v === 4 ? 'Public' : 'Reserved')

export interface Facts { network: string; mask: string | null; wildcard: string | null; from: string; to: string; broadcast: string | null; total: bigint; usable: bigint }
export function facts(n: Net): Facts {
  const a = first(n), z = last(n), total = z - a + 1n
  // /31 has two usable addresses (RFC 3021), and /32 is one computer
  const plain = n.v === 6 || n.prefix >= 31
  const mask = ((1n << 32n) - 1n) ^ ((1n << BigInt(32 - Math.min(32, n.prefix))) - 1n)
  return { network: `${writeIp(a, n.v)}/${n.prefix}`, mask: n.v === 4 ? writeIp(mask, 4) : null, wildcard: n.v === 4 ? writeIp(mask ^ 0xffffffffn, 4) : null, from: writeIp(plain ? a : a + 1n, n.v), to: writeIp(plain ? z : z - 1n, n.v), broadcast: plain ? null : writeIp(z, 4), total, usable: plain ? total : total - 2n }
}
/** The smaller networks inside. At most `most` of them. */
export function split(n: Net, prefix: number, most = 256): { list: string[]; total: bigint } {
  if (prefix < n.prefix || prefix > SIZE[n.v]) throw new Problem(`Choose a number from ${n.prefix} to ${SIZE[n.v]}.`)
  const total = 1n << BigInt(prefix - n.prefix), step = 1n << BigInt(SIZE[n.v] - prefix), a = first(n)
  return { total, list: Array.from({ length: Number(total < BigInt(most) ? total : BigInt(most)) }, (_, i) => `${writeIp(a + step * BigInt(i), n.v)}/${prefix}`) }
}
