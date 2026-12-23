/** Passwords and keys, from the browser's secure random numbers. Never saved. */
import { wordlist } from '@scure/bip39/wordlists/english.js'
import { bytesToBase64, toBase64Url, toHex } from './encode'
import { Problem } from './problem'

/** A fair number from 0 to n - 1. Values that would favour some results are thrown away. */
export function below(n: number): number {
  const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1)
  do crypto.getRandomValues(box); while (box[0] >= limit)
  return box[0] % n
}
const pick = <T>(from: ArrayLike<T>) => from[below(from.length)]
const shuffle = <T>(list: T[]) => { for (let i = list.length - 1; i > 0; i--) { const j = below(i + 1); [list[i], list[j]] = [list[j], list[i]] } return list }

export const SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', signs: '!@#$%^&*()-_=+[]{};:,.?/' }
export interface PasswordOptions { length: number; upper: boolean; digits: boolean; signs: boolean; clear: boolean }
const setsOf = (o: PasswordOptions) => [SETS.lower, o.upper && SETS.upper, o.digits && SETS.digits, o.signs && SETS.signs].filter((s): s is string => !!s).map((s) => (o.clear ? s.replace(/[Il1O0o|]/g, '') : s))

export function password(o: PasswordOptions): string {
  const sets = setsOf(o), all = sets.join('')
  if (o.length < sets.length) throw new Problem(`Use at least ${sets.length} characters.`)
  // At least one of each kind, as many sites ask
  return shuffle([...sets.map((s) => pick(s)), ...Array.from({ length: o.length - sets.length }, () => pick(all))]).join('')
}
export const passwordBits = (o: PasswordOptions) => o.length * Math.log2(setsOf(o).join('').length)

export interface PhraseOptions { words: number; between: string; capitals: boolean; number: boolean }
export function passphrase(o: PhraseOptions): string {
  const w = Array.from({ length: o.words }, () => pick(wordlist)).map((x) => (o.capitals ? x[0].toUpperCase() + x.slice(1) : x))
  if (o.number) w[below(w.length)] += below(10)
  return w.join(o.between)
}
export const phraseBits = (o: PhraseOptions) => o.words * Math.log2(wordlist.length) + (o.number ? Math.log2(10 * o.words) : 0)

export type KeyForm = 'hex' | 'base64url' | 'base64'
export function secret(bytes: number, form: KeyForm, prefix = ''): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes))
  return prefix + (form === 'hex' ? toHex(b) : form === 'base64' ? bytesToBase64(b) : toBase64Url(b))
}
export const pin = (length: number) => Array.from({ length }, () => below(10)).join('')

export function strength(bits: number): { name: string; about: string; good: boolean } {
  if (bits < 40) return { name: 'Weak', about: 'Fine only where a few wrong tries lock it, such as a phone.', good: false }
  if (bits < 64) return { name: 'Fair', about: 'Enough for a site that limits tries. Too short for encryption.', good: false }
  if (bits < 100) return { name: 'Strong', about: 'Good for accounts and password managers.', good: true }
  return { name: 'Very strong', about: 'Good for encryption, keys and tokens.', good: true }
}
