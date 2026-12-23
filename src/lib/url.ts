import { Problem } from './problem'

export type Pair = [name: string, value: string]
export interface Address { url: string; scheme: string; user: string; password: string; host: string; port: string; path: string; pairs: Pair[]; hash: string; added: boolean }

const plus = (s: string) => { const t = s.replace(/\+/g, ' '); try { return decodeURIComponent(t) } catch { return t } }
const soft = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }
const DEFAULT: Record<string, string> = { http: '80', https: '443', ftp: '21', ws: '80', wss: '443' }

export function readUrl(text: string): Address {
  const s = text.trim()
  if (/\s/.test(s)) throw new Problem('An address can’t have spaces. Write %20 instead.', text, text.indexOf(s) + s.search(/\s/))
  const bare = !/^[a-z][a-z\d+.-]*:/i.test(s) || /^[\w.-]+:\d+(\/|$)/.test(s)
  let u: URL
  try { u = new URL(bare ? `https://${s.replace(/^\/\//, '')}` : s) } catch { throw new Problem('This isn’t a complete address. Try https://example.com/page?id=7') }
  const scheme = u.protocol.slice(0, -1)
  return { url: u.href, scheme, user: soft(u.username), password: soft(u.password), host: u.hostname, port: u.port || DEFAULT[scheme] || '', path: u.pathname, pairs: u.search.slice(1).split('&').filter(Boolean).map((p) => { const at = p.indexOf('='); return at < 0 ? [plus(p), ''] : [plus(p.slice(0, at)), plus(p.slice(at + 1))] }), hash: soft(u.hash.slice(1)), added: bare }
}
const code = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
/** The same address with other parameters. Everything else stays. */
export function withPairs(url: string, pairs: Pair[]): string {
  const [before, ...hash] = url.split('#'), base = before.split('?')[0], q = pairs.filter(([n, v]) => n || v).map(([n, v]) => (v ? `${code(n)}=${code(v)}` : code(n))).join('&')
  return base + (q ? `?${q}` : '') + (hash.length ? `#${hash.join('#')}` : '')
}
