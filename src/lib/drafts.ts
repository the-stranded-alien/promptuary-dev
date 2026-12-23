/**
 * What's typed in each tool. It lives in this tab's memory only, so moving between tools keeps it
 * and closing the tab forgets it. People paste tokens and customer data here: NEVER save this.
 */
import { useCallback, useSyncExternalStore } from 'react'

const drafts = new Map<string, unknown>()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setDraft(key: string, value: unknown) { drafts.set(key, value); listeners.forEach((l) => l()) }

export function useDraft<T>(key: string, start: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(subscribe, () => (drafts.has(key) ? (drafts.get(key) as T) : start))
  return [value, useCallback((v: T) => setDraft(key, v), [key])]
}

/** Puts text where a tool will find it. Each tool's main text has the tool's id as its key. */
export const fill = (tool: string, text: string) => setDraft(tool, text)
