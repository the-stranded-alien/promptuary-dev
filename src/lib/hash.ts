import { md5 } from './md5'
import { toHex } from './encode'

export const ALGORITHMS = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
export type Algorithm = (typeof ALGORITHMS)[number]
/** Broken: two different files can be made with the same one. Fine for spotting a bad download. */
export const WEAK: Algorithm[] = ['MD5', 'SHA-1']

export async function hash(data: Uint8Array<ArrayBuffer>, algorithm: Algorithm): Promise<string> {
  return algorithm === 'MD5' ? md5(data) : toHex(new Uint8Array(await crypto.subtle.digest(algorithm, data)))
}

/** A hash that only someone with the key can make. Web Crypto has no MD5 for this. */
export async function hmac(data: Uint8Array<ArrayBuffer>, key: string, algorithm: Exclude<Algorithm, 'MD5'>): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: algorithm }, false, ['sign'])
  return toHex(new Uint8Array(await crypto.subtle.sign('HMAC', k, data)))
}

/** The part of a pasted checksum that matters: "SHA256 (file) = ABC…" and "abc…  file.zip" both work. */
export const cleanHash = (text: string) => (text.match(/\b[\da-f]{32,128}\b/i)?.[0] ?? text.trim()).toLowerCase()
