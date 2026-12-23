/** A tiny History API router: enough for a dozen static routes. */
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') window.addEventListener('popstate', notify)

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l) }
const snapshot = () => window.location.pathname + window.location.hash

/** Current route without slashes: "" for home, "jwt-decoder", etc. */
export function usePath(): { route: string; hash: string } {
  const value = useSyncExternalStore(subscribe, snapshot, () => '/')
  const [path, hash = ''] = value.split('#')
  return { route: path.replace(/^\/+|\/+$/g, ''), hash }
}

export function navigate(to: string, { replace = false } = {}) {
  const [path, hash] = to.split('#')
  const same = path === window.location.pathname || (path === '' && hash)
  if (replace) window.history.replaceState(null, '', to)
  else if (to !== window.location.pathname + window.location.hash) window.history.pushState(null, '', to)
  notify()
  if (hash) {
    requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  } else if (!same) {
    window.scrollTo({ top: 0 })
  }
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || rest.target === '_blank') return
    if (!href.startsWith('/')) return
    e.preventDefault()
    navigate(href)
  }
  return <a href={href} onClick={handle} {...rest} />
}
