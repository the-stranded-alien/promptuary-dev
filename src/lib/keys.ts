/** New key pairs from the browser's own cryptography, as PEM and for SSH. */
import { base64ToBytes, bytesToBase64 } from './encode'

export const KEY_KINDS = [['ed25519', 'Ed25519 (best for SSH)'], ['p256', 'ECDSA P-256'], ['rsa3072', 'RSA 3072'], ['rsa4096', 'RSA 4096'], ['rsa2048', 'RSA 2048']] as const
export type KeyKind = (typeof KEY_KINDS)[number][0]
export interface Keys { privatePem: string; publicPem: string; sshPrivate: string; sshPublic: string; fingerprint: string }

const pem = (name: string, b: ArrayBuffer | Uint8Array, wide = 64) => `-----BEGIN ${name}-----\n${bytesToBase64(b instanceof Uint8Array ? b : new Uint8Array(b)).replace(new RegExp(`.{1,${wide}}`, 'g'), '$&\n')}-----END ${name}-----\n`
const utf8 = (s: string) => new TextEncoder().encode(s)
const join = (...all: Uint8Array[]) => { const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of all) { out.set(a, i); i += a.length } return out }
const u32 = (n: number) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n])
const str = (s: string | Uint8Array) => { const b = typeof s === 'string' ? utf8(s) : s; return join(u32(b.length), b) }
/** A number as SSH writes it: no zeros in front, but one if the first bit is set */
const num = (b: Uint8Array) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i++; const s = b.subarray(i); return str(s[0] & 0x80 ? join(new Uint8Array(1), s) : s) }

export async function makeKeys(kind: KeyKind, comment: string): Promise<Keys> {
  const how = kind === 'ed25519' ? { name: 'Ed25519' } : kind === 'p256' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', modulusLength: Number(kind.slice(3)), publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
  const pair = await crypto.subtle.generateKey(how, true, ['sign', 'verify']) as CryptoKeyPair
  const [pkcs8, spki, jwk] = await Promise.all([crypto.subtle.exportKey('pkcs8', pair.privateKey), crypto.subtle.exportKey('spki', pair.publicKey), crypto.subtle.exportKey('jwk', pair.privateKey)])
  const b = (s?: string) => base64ToBytes(s ?? ''), name = kind === 'ed25519' ? 'ssh-ed25519' : kind === 'p256' ? 'ecdsa-sha2-nistp256' : 'ssh-rsa', note = comment.replace(/[\r\n]+/g, ' ').trim()
  const point = kind === 'p256' ? join(new Uint8Array([4]), b(jwk.x), b(jwk.y)) : b(jwk.x)
  const pub = kind === 'ed25519' ? join(str(name), str(point)) : kind === 'p256' ? join(str(name), str('nistp256'), str(point)) : join(str(name), num(b(jwk.e)), num(b(jwk.n)))
  const priv = kind === 'ed25519' ? join(str(name), str(point), str(join(b(jwk.d), point))) : kind === 'p256' ? join(str(name), str('nistp256'), str(point), num(b(jwk.d))) : join(str(name), num(b(jwk.n)), num(b(jwk.e)), num(b(jwk.d)), num(b(jwk.qi)), num(b(jwk.p)), num(b(jwk.q)))
  const check = crypto.getRandomValues(new Uint8Array(4))
  let secret = join(check, check, priv, str(note))
  secret = join(secret, Uint8Array.from({ length: (8 - (secret.length % 8)) % 8 }, (_, i) => i + 1))
  const file = join(utf8('openssh-key-v1\0'), str('none'), str('none'), str(''), u32(1), str(pub), str(secret))
  const print = bytesToBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', pub))).replace(/=+$/, '')
  return { privatePem: pem('PRIVATE KEY', pkcs8), publicPem: pem('PUBLIC KEY', spki), sshPrivate: pem('OPENSSH PRIVATE KEY', file, 70), sshPublic: `${name} ${bytesToBase64(pub)}${note ? ` ${note}` : ''}\n`, fingerprint: `SHA256:${print}` }
}
