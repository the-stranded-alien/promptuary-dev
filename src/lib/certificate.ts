/** Reads X.509 certificates (PEM or DER) without any library: who it's for, who signed it and until when. */
import { base64ToBytes, toHex } from './encode'
import { attempt, Problem } from './problem'
import { writeIp } from './subnet'

interface Node { tag: number; bytes: Uint8Array; raw: Uint8Array; kids: Node[] }
function read(b: Uint8Array, at: number): [Node, number] {
  const bad = () => new Problem('This certificate is cut short or damaged.')
  const tag = b[at]
  let len = b[at + 1], i = at + 2
  if (len === undefined) throw bad()
  if (len & 0x80) { const n = len & 0x7f; if (!n || n > 4) throw bad(); len = 0; for (let k = 0; k < n; k++) len = len * 256 + b[i++] }
  const end = i + len
  if (!(end <= b.length)) throw bad()
  const node: Node = { tag, bytes: b.subarray(i, end), raw: b.subarray(at, end), kids: [] }
  if (tag & 0x20) while (i < end) { const [k, next] = read(b, i); node.kids.push(k); i = next }
  return [node, end]
}
function oid(b: Uint8Array): string {
  const out: number[] = []
  let n = 0
  for (const x of b) { n = n * 128 + (x & 0x7f); if (!(x & 0x80)) { out.push(n); n = 0 } }
  const f = Math.min(2, Math.floor(out[0] / 40))
  return [f, out[0] - f * 40, ...out.slice(1)].join('.')
}
const words = (n: Node) => (n.tag === 0x1e ? new TextDecoder('utf-16be').decode(n.bytes) : new TextDecoder().decode(n.bytes))
const int = (b: Uint8Array) => b.reduce((n, x) => n * 256n + BigInt(x), 0n)
function time(n: Node): number {
  const s = words(n), long = n.tag === 0x18, y = long ? Number(s.slice(0, 4)) : (Number(s.slice(0, 2)) + 50) % 100 + 1950, r = s.slice(long ? 4 : 2)
  return Date.UTC(y, Number(r.slice(0, 2)) - 1, Number(r.slice(2, 4)), Number(r.slice(4, 6)), Number(r.slice(6, 8)), Number(r.slice(8, 10)) || 0)
}
const NAMES: Record<string, string> = { '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.5': 'serialNumber', '1.2.840.113549.1.9.1': 'email', '0.9.2342.19200300.100.1.25': 'DC' }
const SIGNED: Record<string, string> = { '1.2.840.113549.1.1.5': 'RSA with SHA-1', '1.2.840.113549.1.1.4': 'RSA with MD5', '1.2.840.113549.1.1.11': 'RSA with SHA-256', '1.2.840.113549.1.1.12': 'RSA with SHA-384', '1.2.840.113549.1.1.13': 'RSA with SHA-512', '1.2.840.113549.1.1.10': 'RSA-PSS', '1.2.840.10045.4.3.2': 'ECDSA with SHA-256', '1.2.840.10045.4.3.3': 'ECDSA with SHA-384', '1.2.840.10045.4.3.4': 'ECDSA with SHA-512', '1.3.101.112': 'Ed25519' }
const CURVES: Record<string, string> = { '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521', '1.3.132.0.10': 'secp256k1' }
const USES: Record<string, string> = { '1.3.6.1.5.5.7.3.1': 'Websites and servers', '1.3.6.1.5.5.7.3.2': 'Signing in as a client', '1.3.6.1.5.5.7.3.3': 'Signing software', '1.3.6.1.5.5.7.3.4': 'Email', '1.3.6.1.5.5.7.3.8': 'Time stamps', '1.3.6.1.5.5.7.3.9': 'OCSP answers' }

export interface Cert { subject: string; issuer: string; name: string; from: number; to: number; serial: string; key: string; signature: string; weak: string | null; names: string[]; uses: string[]; authority: boolean; self: boolean; der: Uint8Array<ArrayBuffer> }
const dn = (n: Node) => n.kids.flatMap((set) => set.kids).map((p) => { const id = oid(p.kids[0].bytes); return [NAMES[id] ?? id, words(p.kids[1])] as const })

function parse(der: Uint8Array<ArrayBuffer>): Cert {
  const [cert] = read(der, 0), body = cert.kids[0]?.kids ?? [], k = body[0]?.tag === 0xa0 ? 1 : 0
  const [serial, , issuer, dates, subject, key] = body.slice(k)
  if (!key || !dates?.kids[1]) throw new Problem('This isn’t a certificate.')
  const alg = oid(key.kids[0].kids[0].bytes), signature = oid(cert.kids[1].kids[0].bytes)
  let about = SIGNED[alg] ?? alg, small = false
  if (alg === '1.2.840.113549.1.1.1') { const [rsa] = read(key.kids[1].bytes, 1), bits = int(rsa.kids[0].bytes).toString(2).length; about = `RSA, ${bits} bits`; small = bits < 2048 } else if (alg === '1.2.840.10045.2.1') about = `ECDSA, ${CURVES[oid(key.kids[0].kids[1].bytes)] ?? 'another curve'}`
  const names: string[] = [], uses: string[] = []
  let authority = false
  for (const e of body.find((n) => n.tag === 0xa3)?.kids[0].kids ?? []) {
    const id = oid(e.kids[0].bytes), [inner] = read(e.kids.at(-1)!.bytes, 0)
    if (id === '2.5.29.17') for (const g of inner.kids) { if (g.tag === 0x87) names.push(writeIp(int(g.bytes), g.bytes.length === 4 ? 4 : 6)); else if ([0x81, 0x82, 0x86].includes(g.tag)) names.push(words(g)) }
    if (id === '2.5.29.19') authority = !!inner.kids.find((x) => x.tag === 1)?.bytes[0]
    if (id === '2.5.29.37') for (const u of inner.kids) uses.push(USES[oid(u.bytes)] ?? oid(u.bytes))
  }
  const who = dn(subject), by = dn(issuer), line = (d: typeof who) => d.map(([a, b]) => `${a}=${b}`).join(', ')
  const old = /SHA-1|MD5/.test(SIGNED[signature] ?? '')
  return { subject: line(who), issuer: line(by), name: who.find(([a]) => a === 'CN')?.[1] ?? names[0] ?? line(who), from: time(dates.kids[0]), to: time(dates.kids[1]), serial: toHex(serial.bytes, ':'), key: about, signature: SIGNED[signature] ?? signature, weak: old ? 'Its signature uses an old method that can be forged. Browsers refuse it.' : small ? 'Its key is too short to be safe. Use 2048 bits or more.' : null, names, uses, authority, self: toHex(subject.raw) === toHex(issuer.raw), der }
}
const safe = (der: Uint8Array<ArrayBuffer>) => { const r = attempt(() => parse(der)); if (r.ok) return r.value; throw r.problem.message.startsWith('This') ? r.problem : new Problem('This certificate can’t be read. It may be damaged.') }

export function readCertificates(input: string | Uint8Array<ArrayBuffer>): Cert[] {
  if (typeof input !== 'string') { if (input[0] === 0x30) return [safe(input)]; input = new TextDecoder().decode(input) }
  const blocks = [...input.matchAll(/-----BEGIN ([A-Z0-9 ]+)-----([^-]*)-----END \1-----/g)]
  const certs = blocks.filter((b) => /^(X509 |TRUSTED )?CERTIFICATE$/.test(b[1]))
  if (certs.length) return certs.map((b) => safe(base64ToBytes(b[2])))
  if (/PRIVATE KEY/.test(input)) throw new Problem('This is a private key, not a certificate. Keep it to yourself.')
  if (blocks.length) throw new Problem(`This is a ${blocks[0][1].toLowerCase()}, not a certificate.`)
  if (/-----BEGIN/.test(input)) throw new Problem('The last line, -----END CERTIFICATE-----, is missing.')
  const bare = attempt(() => base64ToBytes(input as string))
  if (bare.ok && bare.value[0] === 0x30) return [safe(bare.value)]
  throw new Problem('This isn’t a certificate. It starts with -----BEGIN CERTIFICATE-----.')
}
