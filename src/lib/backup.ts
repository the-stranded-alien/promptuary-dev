/** One file with what this browser keeps for Dev: settings and favourites. Never what was pasted. */
import { APP_VERSION } from '@/version'
import { localDate } from './platform'
import * as store from './store'

type Kind = 'string' | 'number' | 'boolean' | 'list'
// These names are in people's browsers and backup files. They never change.
export const SAVED: Record<string, Kind> = {
  theme: 'string', contrast: 'boolean', favourites: 'list', recent: 'list', 'keep-recent': 'boolean',
  'json-indent': 'string', 'json-sort': 'boolean', 'json-lenient': 'boolean',
  'convert-from': 'string', 'convert-to': 'string', 'convert-header': 'boolean', 'convert-types': 'boolean', 'convert-delimiter': 'string',
  'compare-space': 'boolean', 'compare-case': 'boolean', 'compare-view': 'string',
  'encode-as': 'string', 'encode-way': 'string', 'encode-plus': 'boolean',
  'uuid-version': 'string', 'uuid-count': 'number', 'uuid-upper': 'boolean', 'uuid-plain': 'boolean',
  'time-zone': 'string', 'cron-utc': 'boolean',
  'nav-open': 'list', 'graph-look': 'string', 'graph-down': 'boolean', 'graph-text': 'boolean', 'schema-down': 'boolean', 'compare-json-text': 'boolean',
  'types-lang': 'string', 'types-style': 'string', 'xml-as': 'string', 'xml-comments': 'boolean', 'sql-dialect': 'string', 'sql-words': 'string', 'sql-indent': 'string',
  'code-language': 'string', 'code-indent': 'string', 'code-semi': 'boolean', 'code-single': 'boolean', 'curl-to': 'string', 'site-paper': 'string', 'site-small': 'boolean',
  'time-places': 'list', 'time-twelve': 'boolean', 'clock-seconds': 'boolean', 'work-from': 'number', 'work-to': 'number', 'date-weekend': 'string',
  'pw-kind': 'string', 'pw-length': 'number', 'pw-upper': 'boolean', 'pw-digits': 'boolean', 'pw-signs': 'boolean', 'pw-clear': 'boolean', 'pw-words': 'number', 'pw-join': 'string', 'pw-caps': 'boolean', 'pw-number': 'boolean', 'pw-bytes': 'number', 'pw-form': 'string', 'pw-pin': 'number',
  'pwhash-kind': 'string', 'pwhash-memory': 'string', 'pwhash-cost': 'string', 'key-kind': 'string', 'key-format': 'string',
  'sample-kind': 'string', 'sample-count': 'number', 'sample-columns': 'list', 'sample-classic': 'boolean',
}
const KEPT_ON_RESET = ['theme', 'contrast']

export type Saved = Record<string, unknown>
const kindOf = (v: unknown): Kind | null => (Array.isArray(v) ? (v.every((x) => typeof x === 'string') ? 'list' : null) : typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? (typeof v as Kind) : null)
const pick = (from: (key: string) => unknown): Saved => {
  const out: Saved = {}
  for (const [key, kind] of Object.entries(SAVED)) { const v = from(key); if (kindOf(v) === kind) out[key] = v }
  return out
}
export const saved = () => pick((k) => store.read<unknown>(k, undefined))

export function makeBackup(): { name: string; blob: Blob } {
  const data = saved()
  const body = { app: 'promptuary-dev', version: 1, appVersion: APP_VERSION, createdAt: new Date().toISOString(), counts: { settings: Object.keys(data).length }, data }
  return { name: `promptuary-dev-backup-${localDate()}.json`, blob: new Blob([JSON.stringify(body, null, 1)], { type: 'application/json' }) }
}

/** Checks a backup file. Throws a message people can read. */
export function readBackup(text: string): { at: number; data: Saved } {
  let b: { app?: unknown; version?: unknown; createdAt?: unknown; data?: unknown } | null = null
  try { b = JSON.parse(text) } catch { /* said below */ }
  if (!b || typeof b.app !== 'string') throw new Error('This file isn’t a backup. Choose a file named promptuary-dev-backup.')
  if (b.app !== 'promptuary-dev') throw new Error('This is a backup from another app. Choose one from Dev.')
  if (typeof b.version !== 'number' || b.version > 1) throw new Error('This backup was made by a newer version of Dev. Reload the page, then try again.')
  const from = (typeof b.data === 'object' && b.data ? b.data : {}) as Saved
  const data = pick((k) => (Object.hasOwn(from, k) ? from[k] : undefined))
  if (!Object.keys(data).length) throw new Error('There’s nothing in this backup.')
  const at = Date.parse(String(b.createdAt))
  return { at: Number.isFinite(at) ? at : Date.now(), data }
}

const put = (s: Saved) => { for (const [k, v] of Object.entries(s)) if (v === undefined) store.remove(k); else store.write(k, v) }
const now = (keys: string[]): Saved => Object.fromEntries(keys.map((k) => [k, store.read<unknown>(k, undefined)]))

/** Favourites are added to the ones here; settings are replaced. Returns how to undo it. */
export function restore(data: Saved): () => void {
  const before = now(Object.keys(data))
  for (const [k, v] of Object.entries(data)) {
    const here = before[k]
    const value = k === 'favourites' && kindOf(here) === 'list' ? [...new Set([...(here as string[]), ...(v as string[])])] : v
    if (!store.write(k, value)) { put(before); throw new Error('There isn’t enough space in this browser for this backup. Nothing was changed.') }
  }
  return () => put(before)
}

/** Forgets favourites, recent tools and each tool's settings. Keeps the theme. Returns how to undo it. */
export function deleteSaved(): () => void {
  const before = now(Object.keys(saved()).filter((k) => !KEPT_ON_RESET.includes(k)))
  for (const k of Object.keys(before)) store.remove(k)
  return () => put(before)
}
