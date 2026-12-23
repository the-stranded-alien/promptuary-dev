import { useEffect, useMemo, useRef, useState } from 'react'
import * as I from '@/icons'
import { useApp } from '@/context/App'
import { Link, navigate, usePath } from '@/lib/router'
import { findTools, GROUPS, TOOLS, type Tool } from '@/lib/tools'
import { APP_VERSION } from '@/version'
import { useMyTools } from '@/lib/myTools'
import { useSaved } from '@/lib/store'
import { MOD } from '@/lib/platform'
import { Dialog, IconButton, Kbd } from './ui'

function Logo() {
  return (
    <Link href="/" className="lockup" aria-label="Promptuary Dev, home">
      <img src="/favicon.svg" alt="" width="28" height="28" />
      <span className="lockup-text"><b>Promptuary</b> <span>Dev</span></span>
    </Link>
  )
}

export function Header({ onMenu }: { onMenu: () => void }) {
  const { dark, setTheme, setOverlay, openSettings } = useApp()
  return (
    <header className="app-header pr-glass">
      <div className="header-start">
        <IconButton label="All tools" icon={I.Menu} onClick={onMenu} className="menu-btn" />
        <Logo />
      </div>
      <div />
      <div className="header-actions">
        <button type="button" className="search-btn" onClick={() => setOverlay('palette')}>
          <I.Search size={14} /><span className="label-sm">Find a tool</span><span aria-hidden="true"><Kbd>{MOD} K</Kbd></span>
        </button>
        <IconButton label={dark ? 'Switch to light theme' : 'Switch to dark theme'} icon={dark ? I.Sun : I.Moon} size={18} onClick={() => setTheme(dark ? 'light' : 'dark')} />
        <IconButton label="Settings" icon={I.Settings} size={18} onClick={() => openSettings()} />
        <IconButton label="Help" icon={I.Help} size={18} onClick={() => setOverlay('help')} />
      </div>
    </header>
  )
}

// ---------------------------------------------------------------- tool list

function ToolLink({ tool, current, star }: { tool: Tool; current?: boolean; star?: boolean }) {
  return (
    <li>
      <Link href={`/${tool.id}`} className="sidebar-link" aria-current={current ? 'page' : undefined}>
        <span className="sidebar-icon"><tool.icon size={18} /></span>{tool.name}
        {star && <span className="sidebar-star"><I.Star size={12} /><span className="sr-only">, favourite</span></span>}
      </Link>
    </li>
  )
}

/** The tools beside every page; a drawer on narrow screens. */
export function Sidebar({ route, open, onClose }: { route: string; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const { favourites } = useMyTools()
  const { hash } = usePath()
  const [q, setQ] = useState('')
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean), shown = findTools(terms), here = TOOLS.find((t) => t.id === route)?.group
  const [expanded, setExpanded] = useSaved<string[]>('nav-open', GROUPS.slice(0, 2))
  useEffect(() => { ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' }) }, [route])
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('[aria-current="page"], a')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { onClose(); before?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  // Close the drawer after choosing a tool
  useEffect(() => { onClose() }, [route, hash, onClose])
  return (
    <>
      {open && <div className="sidebar-scrim" onClick={onClose} aria-hidden="true" />}
      <aside ref={ref} className={`sidebar${open ? ' is-open' : ''}`} aria-label="All tools">
        <div className="sidebar-filter"><I.Search size={14} /><input aria-label="Filter tools" placeholder="Filter tools" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && terms.length && shown[0]) { navigate(`/${shown[0].id}`); setQ('') } if (e.key === 'Escape' && q) { e.stopPropagation(); setQ('') } }} /></div>
        <nav className="sidebar-nav" aria-label="Tools">
          <ul><li><Link href="/" className="sidebar-link" aria-current={route === '' ? 'page' : undefined}><span className="sidebar-icon"><I.Home size={18} /></span>Home</Link></li></ul>
          {!terms.length && favourites.length > 0 && (
            <div className="sidebar-group">
              <p className="sidebar-label" id="nav-favourites">Favourites</p>
              <ul aria-labelledby="nav-favourites">{favourites.map((t) => <ToolLink key={t.id} tool={t} star />)}</ul>
            </div>
          )}
          {GROUPS.map((g) => {
            const list = shown.filter((t) => t.group === g)
            if (!list.length) return null
            const fixed = terms.length > 0 || g === here, isOpen = fixed || expanded.includes(g), id = `nav-${g.replace(/\W+/g, '-').toLowerCase()}`
            return (
              <div key={g} className="sidebar-group">
                <button type="button" className="sidebar-label" aria-expanded={isOpen} aria-controls={id} disabled={fixed} onClick={() => setExpanded((l) => (l.includes(g) ? l.filter((x) => x !== g) : [...l, g]))}><I.ChevronRight size={12} className="sidebar-chevron" />{g}<span className="sidebar-count mono">{list.length}</span></button>
                <ul id={id} hidden={!isOpen}>{list.map((t) => <ToolLink key={t.id} tool={t} current={route === t.id} />)}</ul>
              </div>
            )
          })}
          {!shown.length && <p className="sidebar-empty">No tool matches “{q}”.</p>}
        </nav>
        <div className="sidebar-foot">
          <p className="sidebar-note"><I.Lock size={14} /><span>Runs on your device. Nothing is uploaded.</span></p>
          <a className="sidebar-more" href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps<span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </aside>
    </>
  )
}

// ---------------------------------------------------------------- palette

export function CommandPalette() {
  const { setOverlay, openSettings, dark, setTheme, setHighContrast, highContrast } = useApp()
  const { recent } = useMyTools()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const items = useMemo(() => {
    const cmds = [
      // With nothing typed, the tools used last come first
      ...[...new Set([...(q ? [] : recent), ...TOOLS])].map((t) => ({ id: t.id, label: t.name, hint: t.blurb, icon: t.icon, words: `${t.name} ${t.keywords} ${t.group}`, run: () => navigate(`/${t.id}`) })),
      { id: 'home', label: 'Home', hint: 'All tools', icon: I.Home, words: 'home start tools', run: () => navigate('/') },
      { id: 'theme', label: dark ? 'Light theme' : 'Dark theme', hint: 'Appearance', icon: dark ? I.Sun : I.Moon, words: 'theme dark light mode', run: () => setTheme(dark ? 'light' : 'dark') },
      { id: 'contrast', label: highContrast ? 'Turn off high contrast' : 'Turn on high contrast', hint: 'Appearance', icon: I.Contrast, words: 'contrast accessibility', run: () => setHighContrast(!highContrast) },
      { id: 'settings', label: 'Settings', hint: 'Appearance, storage, versions', icon: I.Settings, words: 'settings preferences', run: () => openSettings() },
      { id: 'backup', label: 'Back up or restore', hint: 'Settings, Storage', icon: I.Storage, words: 'backup back up restore export data storage delete keep', run: () => openSettings('storage') },
      { id: 'install', label: 'Install the app', hint: 'Settings, App', icon: I.Device, words: 'install app offline desktop', run: () => openSettings('app') },
      { id: 'versions', label: 'What’s new', hint: `Version ${APP_VERSION}`, icon: I.History, words: 'whats new versions release changes', run: () => openSettings('versions') },
      { id: 'help', label: 'Help and shortcuts', hint: 'Press ?', icon: I.Help, words: 'help shortcuts keyboard questions', run: () => setOverlay('help') },
    ]
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
    const label = (c: { label: string }) => (terms.length && c.label.toLowerCase().startsWith(terms[0]) ? 0 : 1)
    return cmds.filter((c) => terms.every((t) => c.words.toLowerCase().includes(t))).sort((a, b) => label(a) - label(b))
  }, [q, recent, dark, highContrast, setTheme, setHighContrast, setOverlay, openSettings])
  const pick = (i: number) => {
    const c = items[i]
    if (!c) return
    setOverlay(null)
    c.run()
  }
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [active])
  return (
    <Dialog title="Find a tool" onClose={() => setOverlay(null)}>
      <div className="palette">
        <div className="palette-input">
          <I.Search size={16} />
          <input
            data-autofocus
            aria-label="Search tools and commands"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `pal-${items[active].id}` : undefined}
            placeholder="Format, decode, compare…"
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
              if (e.key === 'Enter') { e.preventDefault(); pick(active) }
            }}
          />
        </div>
        <ul id="palette-list" role="listbox" aria-label="Results" className="palette-list" ref={listRef}>
          {items.map((c, i) => (
            <li key={c.id} id={`pal-${c.id}`} role="option" aria-selected={i === active} className="palette-item" onMouseEnter={() => setActive(i)} onClick={() => pick(i)}>
              <c.icon size={18} />
              <span className="palette-label">{c.label}</span>
              <span className="palette-hint">{c.hint}</span>
            </li>
          ))}
          {!items.length && <li className="palette-empty">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </Dialog>
  )
}

/** Global keyboard shortcuts. */
export function useShortcuts() {
  const { setOverlay, openSettings, overlay, confirmState } = useApp()
  useEffect(() => {
    let g = 0
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.closest('input, textarea, select, [contenteditable="true"]')
      if (confirmState) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOverlay(overlay === 'palette' ? null : 'palette'); return }
      if (typing || overlay || document.querySelector('[role="dialog"]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '?') { e.preventDefault(); setOverlay('help'); return }
      if (e.key === ',') { e.preventDefault(); openSettings(); return }
      if (e.key === '/') { e.preventDefault(); setOverlay('palette'); return }
      if (e.key.toLowerCase() === 'g') { g = Date.now(); return }
      if (Date.now() - g < 900) {
        if (e.key.toLowerCase() === 'h') navigate('/')
        g = 0
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOverlay, openSettings, overlay, confirmState])
}
