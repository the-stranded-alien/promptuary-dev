/** Reading a JSON Web Token, and checking who signed it. */
import { base64ToBytes, bytesToText } from './encode'
import { readJson, toData, writeJson, type Data } from './json'
import { Problem } from './problem'

export interface Token {
  header: string
  payload: string
  algorithm: string
  keyId?: string
  claims: Map<string, Data>
  signature: Uint8Array<ArrayBuffer>
  signed: string
}

export const cleanToken = (text: string) => text.trim().replace(/^(authorization:\s*)?bearer\s+/i, '').replace(/^["']|["']$/g, '').replace(/\s+/g, '')

function part(text: string, name: string): { json: string; data: Map<string, Data> } {
  try {
    const { root } = readJson(bytesToText(base64ToBytes(text)).text)
    const data = toData(root)
    if (data instanceof Map) return { json: writeJson(root), data }
  } catch { /* said below */ }
  throw new Problem(`The ${name} of this token can’t be read. Check that the whole token was copied.`)
}

export function readToken(text: string): Token {
  const token = cleanToken(text), parts = token.split('.')
  if (parts.length === 5) throw new Problem('This token is encrypted (JWE). Only someone with its key can read it.')
  if (parts.length !== 3) throw new Problem(`A token has three parts with dots between them. This has ${parts.length}.`)
  const header = part(parts[0], 'header'), payload = part(parts[1], 'payload')
  const algorithm = header.data.get('alg'), keyId = header.data.get('kid')
  let signature: Uint8Array<ArrayBuffer>
  try { signature = base64ToBytes(parts[2]) } catch { throw new Problem('The signature of this token can’t be read. Check that the whole token was copied.') }
  return { header: header.json, payload: payload.json, claims: payload.data, algorithm: typeof algorithm === 'string' ? algorithm : 'none', keyId: typeof keyId === 'string' ? keyId : undefined, signature, signed: `${parts[0]}.${parts[1]}` }
}

export type Validity = { state: 'valid' | 'expired' | 'early' | 'forever'; at?: number }
/** Whether the token's own dates allow it now. This says nothing about who signed it. */
export function validity(claims: Map<string, Data>, now = Date.now()): Validity {
  const time = (k: string) => { const v = claims.get(k); return typeof v === 'number' ? v * 1000 : undefined }
  const exp = time('exp'), nbf = time('nbf')
  if (exp !== undefined && now >= exp) return { state: 'expired', at: exp }
  if (nbf !== undefined && now < nbf) return { state: 'early', at: nbf }
  return exp === undefined ? { state: 'forever' } : { state: 'valid', at: exp }
}

export const CLAIMS: Record<string, string> = { iss: 'Issued by', sub: 'About', aud: 'Meant for', exp: 'Expires', nbf: 'Not valid before', iat: 'Issued', jti: 'Token ID', scope: 'Allows', azp: 'Requested by' }

const SHA: Record<string, string> = { 256: 'SHA-256', 384: 'SHA-384', 512: 'SHA-512' }
const CURVE: Record<string, string> = { 256: 'P-256', 384: 'P-384', 512: 'P-521' }

type Kind = { make: AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams | HmacImportParams; check: AlgorithmIdentifier | RsaPssParams | EcdsaParams }
function kindOf(algorithm: string): Kind | null {
  if (algorithm === 'EdDSA' || algorithm === 'Ed25519') return { make: { name: 'Ed25519' }, check: { name: 'Ed25519' } }
  const [, family, bits] = /^(HS|RS|PS|ES)(256|384|512)$/.exec(algorithm) ?? []
  const hash = SHA[bits]
  switch (family) {
    case 'HS': return { make: { name: 'HMAC', hash }, check: { name: 'HMAC' } }
    case 'RS': return { make: { name: 'RSASSA-PKCS1-v1_5', hash }, check: { name: 'RSASSA-PKCS1-v1_5' } }
    case 'PS': return { make: { name: 'RSA-PSS', hash }, check: { name: 'RSA-PSS', saltLength: Number(bits) / 8 } as RsaPssParams }
    case 'ES': return { make: { name: 'ECDSA', namedCurve: CURVE[bits] }, check: { name: 'ECDSA', hash } as EcdsaParams }
    default: return null
  }
}

function jwkFrom(text: string, keyId?: string): JsonWebKey {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Problem('This key looks like JSON, but it can’t be read.') }
  const set = (raw as { keys?: (JsonWebKey & { kid?: string })[] }).keys
  if (!Array.isArray(set)) return raw as JsonWebKey
  const found = keyId ? set.find((k) => k.kid === keyId) : set.length === 1 ? set[0] : undefined
  if (!found) throw new Problem(keyId ? `None of these keys is the token’s key (${keyId}).` : 'There are several keys here and the token doesn’t say which is its own. Paste one key.')
  return found
}

/** True when the signature fits the key. Throws a sentence when the key can't be used. */
export async function verify(token: Token, keyText: string, { secretIsBase64 = false } = {}): Promise<boolean> {
  if (token.algorithm.toLowerCase() === 'none') throw new Problem('This token isn’t signed, so anyone could have written it.')
  const kind = kindOf(token.algorithm)
  if (!kind) throw new Problem(`Dev can’t check ${token.algorithm} signatures.`)
  const key = keyText.trim()
  let made: CryptoKey
  if (token.algorithm.startsWith('HS')) {
    const secret = secretIsBase64 ? base64ToBytes(key) : new TextEncoder().encode(keyText)
    if (!secret.length) throw new Problem('Type the secret first.')
    made = await crypto.subtle.importKey('raw', secret, kind.make, false, ['verify'])
  } else {
    if (/PRIVATE KEY/.test(key)) throw new Problem('That’s a private key, which should never leave its server. Use the public key.')
    if (/BEGIN CERTIFICATE/.test(key)) throw new Problem('That’s a certificate. Take its public key first: openssl x509 -pubkey -noout -in cert.pem')
    if (/BEGIN RSA PUBLIC KEY/.test(key)) throw new Problem('That’s an older kind of key file. Change it first: openssl rsa -RSAPublicKey_in -pubout -in key.pem')
    try {
      if (key.startsWith('{')) {
        // Limits such as key_ops and use are for the server's own code
        const { kty, n, e, crv, x, y } = jwkFrom(key, token.keyId)
        made = await crypto.subtle.importKey('jwk', { kty, n, e, crv, x, y }, kind.make, false, ['verify'])
      } else made = await crypto.subtle.importKey('spki', base64ToBytes(key.replace(/-----[^-]+-----/g, '')), kind.make, false, ['verify'])
    } catch (e) {
      if (e instanceof Problem && /key/.test(e.message)) throw e
      throw new Problem(`This key doesn’t work with ${token.algorithm}. Paste the public key as PEM (“BEGIN PUBLIC KEY”) or as a JWK.`)
    }
  }
  return crypto.subtle.verify(kind.check, made, token.signature, new TextEncoder().encode(token.signed))
}
