/** Favourite and recently used tools, saved in this browser. */
import { useCallback, useMemo } from 'react'
import { toolById, type Tool } from './tools'
import { useSaved } from './store'

const known = (ids: unknown[]) => ids.map((id) => (typeof id === 'string' ? toolById(id) : undefined)).filter((t): t is Tool => !!t)

export function useMyTools() {
  const [favIds, setFav] = useSaved<string[]>('favourites', [])
  const [recentIds, setRecent] = useSaved<string[]>('recent', [])
  const [keepRecent, setKeep] = useSaved('keep-recent', true)
  const favourites = useMemo(() => known(favIds), [favIds])
  const recent = useMemo(() => (keepRecent ? known(recentIds).filter((t) => !favIds.includes(t.id)) : []), [recentIds, favIds, keepRecent])
  const toggleFavourite = useCallback((id: string) => setFav((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])), [setFav])
  const visit = useCallback((id: string) => { if (keepRecent) setRecent((ids) => (ids[0] === id ? ids : [id, ...ids.filter((x) => x !== id)].slice(0, 12))) }, [keepRecent, setRecent])
  const setKeepRecent = useCallback((on: boolean) => { setKeep(on); if (!on) setRecent([]) }, [setKeep, setRecent])
  return { favourites, recent, keepRecent, toggleFavourite, visit, setKeepRecent }
}
