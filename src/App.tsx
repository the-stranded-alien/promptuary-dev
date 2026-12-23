import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { AppProvider, useApp } from '@/context/App'
import { IconStyleContext } from '@/icons'
import { usePath } from '@/lib/router'
import { CommandPalette, Header, Sidebar, useShortcuts } from '@/components/Shell'
import { SettingsDialog } from '@/components/Settings'
import { HelpDialog } from '@/components/Help'
import { WhatsNew } from '@/components/WhatsNew'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { isMissingCode, registerWorker } from '@/lib/pwa'
import { whenFull } from '@/lib/store'
import { ConfirmHost, Toasts } from '@/components/ui'
import Home from '@/pages/Home'
import NotFound from '@/pages/NotFound'
import aliases from '@/lib/aliases.json'

type Page = React.LazyExoticComponent<() => React.JSX.Element>
const PAGES: Record<string, Page> = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: () => React.JSX.Element }>('./pages/tools/*.tsx')).map(([path, load]) => [path.replace(/^.*\/|\.tsx$/g, ''), lazy(load)]),
)
const idOf = (route: string) => (Object.hasOwn(aliases, route) ? aliases[route as keyof typeof aliases] : route)

function Route({ id }: { id: string }) {
  const Page = Object.hasOwn(PAGES, id) ? PAGES[id] : null
  useEffect(() => { if (!Page) document.title = id ? 'Page not found · Dev' : 'Dev' }, [Page, id])
  if (!id) return <Home />
  if (!Page) return <NotFound />
  return (
    <Suspense fallback={<div className="page-loading" role="status"><span className="sr-only">Loading</span><div className="skeleton-bar" /><div className="skeleton-body" /></div>}>
      <Page />
    </Suspense>
  )
}

function Chrome() {
  const { overlay, dark, toast, openSettings } = useApp()
  const id = idOf(usePath().route)
  const [navOpen, setNavOpen] = useState(false)
  const closeNav = useCallback(() => setNavOpen(false), [])
  useShortcuts()
  useEffect(() => {
    const reload = { label: 'Reload', run: () => location.reload() }
    registerWorker(() => toast('Dev was updated. Reloading forgets what you pasted.', { action: reload }))
    const gone = (e: Event) => { if (isMissingCode((e as Event & { payload?: unknown }).payload)) toast('Dev was updated. Reload to open this tool.', { action: reload }) }
    window.addEventListener('vite:preloadError', gone)
    let told = false
    whenFull(() => { if (!told) { told = true; toast('This browser has no space left, so your settings aren’t saved.', { tone: 'danger', action: { label: 'Open Storage', run: () => openSettings('storage') } }) } })
    return () => window.removeEventListener('vite:preloadError', gone)
  }, [toast, openSettings])
  return (
    <IconStyleContext.Provider value={dark ? 'filled' : 'two-tone'}>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header onMenu={() => setNavOpen(true)} />
      <div className="app-shell">
        <Sidebar route={id} open={navOpen} onClose={closeNav} />
        <main id="main" tabIndex={-1}>
          <ErrorBoundary key={id}><Route id={id} /></ErrorBoundary>
        </main>
      </div>
      {overlay === 'palette' && <CommandPalette />}
      {overlay === 'help' && <HelpDialog />}
      {overlay === 'settings' && <SettingsDialog />}
      {!overlay && <WhatsNew />}
      <ConfirmHost />
      <Toasts />
    </IconStyleContext.Provider>
  )
}

export default function App() {
  return <AppProvider><Chrome /></AppProvider>
}
