import { useState } from 'react'
import * as I from '@/icons'
import { useApp } from '@/context/App'
import * as store from '@/lib/store'
import { isUpdate } from '@/lib/pwa'
import { APP_VERSION, RELEASES } from '@/version'
import { Button, IconButton } from './ui'

// Read once, before anything is saved
const updated = isUpdate(APP_VERSION, store.read<string | null>('last-version', null), store.keys().length > 0)
if (store.read<string | null>('last-version', null) !== APP_VERSION) store.write('last-version', APP_VERSION)

/** One quiet card, the first time the app is opened after an update. */
export function WhatsNew() {
  const { openSettings } = useApp()
  const [shown, setShown] = useState(updated)
  if (!shown) return null
  return (
    <aside className="whats-new" aria-labelledby="whats-new">
      <div className="whats-new-head"><I.Zap size={18} /><h2 id="whats-new">What’s new in {RELEASES[0].version}</h2><IconButton label="Close" icon={I.X} size={14} onClick={() => setShown(false)} /></div>
      <ul>{RELEASES[0].notes.map((n) => <li key={n}>{n}</li>)}</ul>
      <Button size="sm" onClick={() => { setShown(false); openSettings('versions') }}>See all versions</Button>
    </aside>
  )
}
