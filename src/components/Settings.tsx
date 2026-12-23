import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as I from '@/icons'
import { useApp, type SettingsSection, type ThemeChoice } from '@/context/App'
import { deleteSaved, makeBackup, readBackup, restore } from '@/lib/backup'
import { downloadBlob, formatSize } from '@/lib/files'
import { useMyTools } from '@/lib/myTools'
import { dayText } from '@/lib/platform'
import { install, useInstall } from '@/lib/pwa'
import * as store from '@/lib/store'
import { APP_VERSION, RELEASES } from '@/version'
import { Button, Dialog, Switch } from './ui'

const SECTIONS: { id: SettingsSection; label: string; icon: I.IconComponent; note: string }[] = [
  { id: 'appearance', label: 'Appearance', icon: I.Theme, note: 'How Dev looks on this device.' },
  { id: 'features', label: 'Features', icon: I.Sliders, note: 'Turn extras on or off.' },
  { id: 'storage', label: 'Storage', icon: I.Storage, note: 'What Dev keeps in this browser.' },
  { id: 'app', label: 'App', icon: I.Device, note: 'Install it, and use it offline.' },
  { id: 'versions', label: 'Versions', icon: I.History, note: 'What changed, and when.' },
  { id: 'about', label: 'About', icon: I.Info, note: '' },
]

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children?: ReactNode }) {
  return <div className="set-row"><div><p className="set-label">{label}</p>{hint && <p className="field-hint">{hint}</p>}</div>{children}</div>
}

function Appearance() {
  const { theme, setTheme, highContrast, setHighContrast } = useApp()
  const themes: [ThemeChoice, string][] = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]
  return (
    <>
      <fieldset className="themes">
        <legend className="set-label">Theme</legend>
        {themes.map(([id, label]) => (
          <label key={id} className="theme-card">
            <input type="radio" name="theme" value={id} checked={theme === id} onChange={() => setTheme(id)} />
            <span className={`theme-mini theme-mini-${id}`} aria-hidden="true"><i /><i /><i /></span>
            <span className="theme-name">{label}{theme === id && <I.Check size={14} />}</span>
          </label>
        ))}
      </fieldset>
      <Switch label="High contrast" hint="Stronger text and borders. Works with light and dark." checked={highContrast} onChange={setHighContrast} />
    </>
  )
}

function Features() {
  const { keepRecent, setKeepRecent, recent } = useMyTools()
  return <Switch label="Remember recent tools" hint={`The tools you used last, first in Find a tool. Turning this off forgets them.${keepRecent && recent.length ? ` ${recent.length} remembered now.` : ''}`} checked={keepRecent} onChange={setKeepRecent} />
}

function Storage() {
  const { askConfirm, toast } = useApp()
  const [space, setSpace] = useState<{ usage?: number; quota?: number } | null>(null)
  const [kept, setKept] = useState<boolean | null>(null)
  const [last, setLast] = store.useSaved('last-backup', 0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    navigator.storage?.estimate?.().then(setSpace).catch(() => {})
    navigator.storage?.persisted?.().then(setKept).catch(() => {})
  }, [])
  const keep = async () => {
    const ok = await navigator.storage.persist().catch(() => false)
    setKept(ok)
    toast(ok ? 'Protected. The browser won’t clear this by itself.' : 'The browser said no for now. Back up instead, and try again after using Dev for a while.', { tone: ok ? 'success' : 'info' })
  }
  const backUp = () => {
    const { name, blob } = makeBackup()
    downloadBlob(blob, name)
    setLast(Date.now())
    toast(`Saved ${name}.`, { tone: 'success' })
  }
  const open = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > 1024 * 1024) throw new Error('This file is too large to be a backup from Dev.')
      const backup = readBackup(await file.text())
      const ok = await askConfirm({ title: `Restore the backup from ${dayText(backup.at)}?`, body: 'Its settings replace the ones here, and its favourites are added to yours. You can undo it.', confirm: 'Restore' })
      if (!ok) return
      const undo = restore(backup.data)
      toast('Backup restored.', { tone: 'success', action: { label: 'Undo', run: undo } })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'This file couldn’t be read.', { tone: 'danger' })
    }
  }
  const removeAll = async () => {
    if (!(await askConfirm({ title: 'Delete everything saved?', body: 'This forgets your favourites, recent tools and each tool’s settings in this browser. Your theme stays.', confirm: 'Delete', danger: true }))) return
    const undo = deleteSaved()
    toast('Favourites and tool settings deleted.', { action: { label: 'Undo', run: undo } })
  }
  return (
    <>
      {space?.usage !== undefined && (
        <div className="space">
          <Row label="Space used"><span className="muted mono">{formatSize(space.usage)}{space.quota ? ` of ${formatSize(space.quota)}` : ''}</span></Row>
          <div className="progress" aria-hidden="true"><div className="progress-bar" style={{ width: `${Math.max(1, Math.min(100, (100 * space.usage) / (space.quota || space.usage || 1)))}%` }} /></div>
          <p className="field-hint">Mostly the offline copy of the tools.</p>
        </div>
      )}
      {typeof navigator !== 'undefined' && !!navigator.storage?.persist && (
        <Row label="Keep my data" hint={kept ? 'Protected: the browser won’t clear this by itself.' : 'Browsers may clear sites’ data when the disk is nearly full. Ask this one not to.'}>
          {kept ? <span className="status-ok"><I.CheckCircle size={16} />Protected</span> : <Button size="sm" icon={I.Shield} onClick={keep}>Keep my data</Button>}
        </Row>
      )}
      <Row label="Back up" hint={`One file with your favourites and settings. ${last ? `Last backup: ${dayText(last)}.` : 'No backup yet.'}`}><Button size="sm" variant="primary" icon={I.Download} onClick={backUp}>Back up</Button></Row>
      <Row label="Restore" hint="Puts back what’s in a backup file.">
        <Button size="sm" icon={I.Upload} onClick={() => input.current?.click()}>Restore…</Button>
        <input ref={input} type="file" hidden aria-label="Backup file" accept=".json,application/json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} />
      </Row>
      <Row label="What you paste" hint="Never saved. It stays in this tab’s memory, and closing or reloading the tab forgets it." />
      <Row label="Delete everything" hint="Favourites, recent tools and each tool’s settings."><Button size="sm" variant="danger" icon={I.Trash} onClick={removeAll}>Delete…</Button></Row>
    </>
  )
}

function AppPanel() {
  const state = useInstall()
  return (
    <>
      <p className="muted">Installed, Dev opens in its own window, from your dock or home screen. Every tool works offline either way.</p>
      <div className="set-row">
        <img src="/icon-192.png" alt="" width={42} height={42} />
        <div className="grow"><p className="set-label">Dev</p><p className="field-hint">Version {APP_VERSION}</p></div>
        {state === 'installed' && <span className="status-ok"><I.CheckCircle size={16} />Installed</span>}
        {state === 'available' && <Button size="sm" variant="primary" onClick={() => void install()}>Install</Button>}
      </div>
      {state === 'unavailable' && <p className="field-hint">This browser doesn’t offer installing from here. In Chrome or Edge, use the install icon in the address bar. In Safari, choose File → Add to Dock on a Mac, or Share → Add to Home Screen on iPhone and iPad.</p>}
    </>
  )
}

const Versions = () => RELEASES.map((r) => (
  <div key={r.version} className="release">
    <h4>Version {r.version}</h4>
    <time className="field-hint" dateTime={r.date}>{dayText(r.date)}</time>
    <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
  </div>
))

const About = () => (
  <>
    <img src="/favicon.svg" alt="" width={48} height={48} />
    <h4>Promptuary Dev <span className="field-hint">Version {APP_VERSION}</span></h4>
    <p>Everyday developer tools that run in your browser. Paste tokens, logs and customer data without sending them to anyone.</p>
    <p className="muted footer-note"><I.Lock size={14} /> No account, no tracking, and nothing is uploaded.</p>
    <div className="quick-picks">
      <a className="btn btn-secondary btn-sm" href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps<span className="sr-only"> (opens in a new tab)</span></a>
      <a className="btn btn-secondary btn-sm" href="https://github.com/the-stranded-alien/promptuary-dev" target="_blank" rel="noopener">Source on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
      <a className="btn btn-secondary btn-sm" href="/licences.txt" target="_blank" rel="noopener">Open-source licences<span className="sr-only"> (opens in a new tab)</span></a>
    </div>
  </>
)

const PANELS: Record<SettingsSection, () => ReactNode> = { appearance: Appearance, features: Features, storage: Storage, app: AppPanel, versions: Versions, about: About }

export function SettingsDialog() {
  const { setOverlay, section, openSettings } = useApp()
  const Panel = PANELS[section]
  const here = SECTIONS.find((s) => s.id === section)!
  return (
    <Dialog title="Settings" note="Saved in this browser." onClose={() => setOverlay(null)} className="settings-dialog">
      <nav className="settings-nav" aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" aria-current={section === s.id ? 'true' : undefined} data-autofocus={section === s.id || undefined} onClick={() => openSettings(s.id)}><s.icon size={16} />{s.label}</button>
        ))}
      </nav>
      <section className="settings-panel" aria-labelledby="settings-section" tabIndex={0} key={section}>
        <header><h3 id="settings-section">{here.label}</h3>{here.note && <p className="field-hint">{here.note}</p>}</header>
        <Panel />
      </section>
    </Dialog>
  )
}
