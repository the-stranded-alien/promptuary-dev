/**
 * What the app keeps in localStorage. Every access is guarded: storage can be full or blocked.
 * Values are shared by the whole app and by every open tab, through useSaved().
 */
import { useCallback, useState, useSyncExternalStore } from 'react'

const PREFIX = 'dev-'

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw == null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

// Values in use, already checked. `unsaved` are the ones storage refused: they live here until it accepts them.
const cache = new Map<string, unknown>()
const unsaved = new Set<string>()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
let onFull: (() => void) | null = null
/** Called when something can't be saved (storage is full or blocked). */
export const whenFull = (run: () => void) => { onFull = run }

export function write(key: string, value: unknown): boolean {
  cache.set(key, value)
  let ok = true
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
    unsaved.delete(key)
  } catch {
    ok = false
    unsaved.add(key)
    onFull?.()
  }
  tell()
  return ok
}

export function remove(key: string) {
  try { localStorage.removeItem(PREFIX + key) } catch { /* blocked: nothing was saved */ }
  cache.delete(key)
  unsaved.delete(key)
  tell()
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null) cache.clear()
    else if (e.key.startsWith(PREFIX)) { cache.delete(e.key.slice(PREFIX.length)); unsaved.delete(e.key.slice(PREFIX.length)) }
    else return
    tell()
  })
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Makes a saved value safe to use: anything of the wrong type falls back, and fields that are
 * missing (saved by an older version) are filled in. Items of a list must be the same type as the
 * fallback's first item.
 */
export function fit<T>(value: unknown, fallback: T): T {
  if (value === undefined || value === null) return fallback
  if (Array.isArray(fallback)) return (Array.isArray(value) ? (fallback.length ? value.filter((v) => typeof v === typeof fallback[0] && isRecord(v) === isRecord(fallback[0])) : value) : fallback) as T
  if (isRecord(fallback)) {
    if (!isRecord(value)) return fallback
    const out: Record<string, unknown> = { ...value }
    for (const [k, v] of Object.entries(fallback)) out[k] = v === undefined ? value[k] : fit(value[k], v)
    return out as T
  }
  if (typeof fallback === 'number') return (typeof value === 'number' && Number.isFinite(value) ? value : fallback) as T
  return (typeof value === typeof fallback ? value : fallback) as T
}

function current<T>(key: string, fallback: T): T {
  if (!cache.has(key)) cache.set(key, fit(read(key, undefined), fallback))
  return cache.get(key) as T
}

/** The newest value, straight from storage: another tab may have changed it a moment ago. */
function latest<T>(key: string, fallback: T): T {
  if (!unsaved.has(key)) cache.delete(key)
  return current(key, fallback)
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

type Update<T> = T | ((value: T) => T)
/** Like useState, but saved, and the same in every open tab. Nothing is written until it changes. */
export function useSaved<T>(key: string, fallback: T | (() => T)): [T, (next: Update<T>) => void] {
  const [start] = useState(fallback)
  const value = useSyncExternalStore(subscribe, () => current(key, start))
  const set = useCallback((next: Update<T>) => { write(key, typeof next === 'function' ? (next as (v: T) => T)(latest(key, start)) : next) }, [key, start])
  return [value, set]
}

/** Tests only. */
export const forget = () => { cache.clear(); unsaved.clear() }

/** Every key this app has saved in this browser. */
export function keys(): string[] {
  try { return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)) } catch { return [] }
}
