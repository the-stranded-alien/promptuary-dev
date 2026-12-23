import { useMemo, useState, useSyncExternalStore } from 'react'
import { Explorer, type Now } from './explorer'
import type { Source } from './model'

const never = () => () => {}
const nothing = () => null
/** An explorer for this data. When the data changes a little, what was open stays open. */
export function useExplorer(root: Source | null, name: string, { down, changed }: { down: boolean; changed?: boolean }): { explorer: Explorer | null; now: Now | null } {
  const [make] = useState(() => { let last: Explorer | null = null; return (source: Source, title: string, o: { down: boolean; changed?: boolean }) => (last = new Explorer(source, title, { ...o, last: o.changed ? null : last })) })
  // The direction only matters for a new one: turning an open graph keeps what's open
  const [start] = useState(down)
  const explorer = useMemo(() => (root ? make(root, name, { down: start, changed }) : null), [root, name, make, start, changed])
  const now = useSyncExternalStore<Now | null>(explorer?.subscribe ?? never, explorer?.get ?? nothing)
  return { explorer, now }
}
