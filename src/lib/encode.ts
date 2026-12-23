/** Text to and from the encodings people meet every day. Text is always UTF-8. */
import { Problem } from './problem'

export type Encoding = 'base64' | 'base64url' | 'url' | 'html' | 'hex' | 'unicode'

const utf8 = new TextEncoder()
export function bytesToBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
export const toBase64Url = (bytes: Uint8Array) => bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const toHex = (bytes: Uint8Array, between = '') => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(between)

/** Reads both kinds of Base64, with or without = at the end, over several lines or as a data: address. */
export function base64ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const start = /^\s*data:[^,]*;base64,/i.exec(text)?.[0].length ?? 0
  const bad = /[^A-Za-z0-9+/\-_=\s]/.exec(text.slice(start))
  if (bad) throw new Problem(`“${bad[0]}” isn’t used in Base64.`, text, start + bad.index)
  const s = text.slice(start).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  if (s.includes('=')) throw new Problem('An = is in the middle. In Base64 it can only be at the end.', text, text.indexOf('=', start))
  if (s.length % 4 === 1) throw new Problem('This Base64 is cut short: a character is missing.')
  const raw = atob(s), out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function hexToBytes(text: string): Uint8Array<ArrayBuffer> {
  const s = text.replace(/0x|\\x/gi, ' ').replace(/[\s:,-]+/g, '')
  const bad = /[^\da-f]/i.exec(s)
  if (bad) throw new Problem(`“${bad[0]}” isn’t a hex digit. Hex uses 0 to 9 and a to f.`)
  if (s.length % 2) throw new Problem('Hex comes in pairs, and one digit is missing.')
  return new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)))
}

export interface Decoded { text: string; note?: string }
export function bytesToText(bytes: Uint8Array): Decoded {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }
  } catch {
    return { text: toHex(bytes, ' '), note: 'This isn’t text: it’s probably a file, such as a picture. Its bytes are shown in hex.' }
  }
}

const HTML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const named = (entity: string) => { const t = document.createElement('textarea'); t.innerHTML = entity; return t.value }

const SHORT: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' }

export function encode(text: string, as: Encoding): string {
  switch (as) {
    case 'base64': return bytesToBase64(utf8.encode(text))
    case 'base64url': return toBase64Url(utf8.encode(text))
    case 'hex': return toHex(utf8.encode(text), ' ')
    case 'html': return text.replace(/[&<>"']/g, (c) => HTML[c])
    case 'unicode': return text.replace(/[^\x20-\x7e\n]|\\/g, (c) => (c === '\\' ? '\\\\' : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`))
    case 'url':
      try { return encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`) } catch { throw new Problem('There’s half a character in this text, often from cutting an emoji in two. Delete it and try again.') }
  }
}

export function decode(text: string, as: Encoding, { plus = true } = {}): Decoded {
  switch (as) {
    case 'base64': case 'base64url': return bytesToText(base64ToBytes(text))
    case 'hex': return bytesToText(hexToBytes(text))
    case 'html': return { text: text.replace(/&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/gi, named) }
    case 'unicode': return { text: text.replace(/\\(?:u\{([\da-f]{1,6})\}|u([\da-f]{4})|x([\da-f]{2})|([nrtbfv0])|(["'\\/]))/gi, (all, long, four, two, short, same) => {
      if (same) return same
      if (short) return SHORT[short] ?? all
      const code = parseInt(long ?? four ?? two, 16)
      return code > 0x10ffff ? all : long ? String.fromCodePoint(code) : String.fromCharCode(code)
    }) }
    case 'url': {
      const s = plus ? text.replace(/\+/g, ' ') : text
      const bad = /%(?![\da-f]{2})/i.exec(s)
      if (bad) throw new Problem('A % needs two hex digits after it, like %20. Write a real % as %25.', text, bad.index)
      try { return { text: decodeURIComponent(s) } } catch { throw new Problem('These % codes aren’t UTF-8 text, or one is cut off.') }
    }
  }
}
