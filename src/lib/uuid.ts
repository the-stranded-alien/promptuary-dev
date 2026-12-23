import { Problem } from './problem'

const shape = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

/** Random. The usual choice. */
export function v4(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80
  return shape([...b].map((x) => x.toString(16).padStart(2, '0')).join(''))
}

let lastTime = 0, count = 0
/** Starts with the time, so new ones sort after old ones. In the same millisecond a counter keeps the order (RFC 9562, method 1). */
export function v7(now = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  if (now > lastTime) { lastTime = now; count = ((b[6] & 0x07) << 8) | b[7] }
  else if (++count > 0xfff) { lastTime++; count = 0 }
  const time = lastTime.toString(16).padStart(12, '0')
  for (let i = 0; i < 6; i++) b[i] = parseInt(time.slice(i * 2, i * 2 + 2), 16)
  b[6] = 0x70 | (count >> 8); b[7] = count & 0xff; b[8] = (b[8] & 0x3f) | 0x80
  return shape([...b].map((x) => x.toString(16).padStart(2, '0')).join(''))
}

export interface UuidInfo { uuid: string; version: string; about: string; time?: number }
const ABOUT: Record<number, string> = {
  1: 'Made from the time and the computer’s network address.', 2: 'An old kind for DCE security. Rarely seen.', 3: 'Made from a name, with MD5. The same name always gives the same UUID.',
  4: 'Random.', 5: 'Made from a name, with SHA-1. The same name always gives the same UUID.', 6: 'Like version 1, but in an order that sorts by time.', 7: 'Starts with the time, then random. Sorts by when it was made.', 8: 'Made in a way its author chose.',
}

export function inspect(text: string): UuidInfo {
  const hex = text.trim().replace(/^urn:uuid:/i, '').replace(/[{}-]/g, '').toLowerCase()
  if (!/^[\da-f]{32}$/.test(hex)) throw new Problem(/[^\da-f]/.test(hex) ? 'A UUID holds only 0 to 9, a to f and hyphens.' : `A UUID has 32 digits. This has ${hex.length}.`)
  const uuid = shape(hex)
  if (/^0+$/.test(hex)) return { uuid, version: 'Nil', about: 'All zeros: stands for “no value”.' }
  if (/^f+$/.test(hex)) return { uuid, version: 'Max', about: 'All ones: sorts after every other UUID.' }
  const v = parseInt(hex[12], 16)
  if (!/[89ab]/.test(hex[16]) || !ABOUT[v]) return { uuid, version: 'Unknown', about: 'It has the right shape, but isn’t a standard version.' }
  let time: number | undefined
  if (v === 7) time = parseInt(hex.slice(0, 12), 16)
  // 100-nanosecond steps since 15 October 1582
  if (v === 1 || v === 6) time = Number((BigInt(`0x${v === 1 ? hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8) : hex.slice(0, 12) + hex.slice(13, 16)}`) - 122192928000000000n) / 10000n)
  return { uuid, version: `Version ${v}`, about: ABOUT[v], time }
}
