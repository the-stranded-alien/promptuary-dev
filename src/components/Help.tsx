import { useState } from 'react'
import * as I from '@/icons'
import { useApp, type SettingsSection } from '@/context/App'
import { MOD } from '@/lib/platform'
import { Dialog, Kbd } from './ui'

const SHORTCUTS: [string[], string][] = [
  [[MOD, 'K'], 'Find a tool or an action'], [['/'], 'Find a tool or an action'], [['?'], 'Help and shortcuts'], [[','], 'Settings'], [['G', 'H'], 'Go home'], [['Esc'], 'Close what’s open'],
]
interface Topic { q: string; a: string; open?: [string, SettingsSection] }
const TOPICS: { title: string; items: Topic[] }[] = [
  { title: 'Getting started', items: [
    { q: 'Which tool do I need?', a: 'Paste what you have on the home page. Dev looks at it and suggests tools. Or press the search button and type what you want to do, like “epoch” or “checksum”.' },
    { q: 'Opening a file', a: 'Press Open file, or drop the file on the text. Text files up to 20 MB work.' },
    { q: 'Using a result in another tool', a: 'Press Use in… beside a result, and choose the tool.' },
    { q: 'Favourites', a: 'Press the star beside a tool’s name. Favourites are at the top of the tool list.' },
  ] },
  { title: 'Privacy', items: [
    { q: 'Where does what I paste go?', a: 'Nowhere. It stays in this tab’s memory: it is never saved and never sent. Closing or reloading the tab forgets it. The page also tells your browser to block any connection to another site.' },
    { q: 'What is saved?', a: 'Your theme, favourites, the tools you used last and each tool’s settings, such as the indent. Nothing you paste.', open: ['Open Storage', 'storage'] },
  ] },
  { title: 'Graphs', items: [
    { q: 'Moving around a graph', a: 'Drag to move, and pinch or turn the wheel to zoom. With the keyboard: arrow keys go from card to card, J and K go through a card’s lines, Enter opens or folds, + and - zoom, and F shows everything.' },
    { q: 'Changing a value in the graph', a: 'Double-click it, or select it and press Edit. The text beside the graph changes too, and Undo takes it back.' },
    { q: 'Very large files', a: 'Files up to 200 MB open in JSON graph. Long lists show their first 25 items; press Show more, or search to go straight to a value.' },
    { q: 'I can’t use a graph', a: 'Choose Outline or Table above it. Both are ordinary text that screen readers can read.' },
  ] },
  { title: 'Good to know', items: [
    { q: 'Saving a whole website as a PDF', a: 'Website to PDF gives you a small program to run on your own computer, because a web page isn’t allowed to read other websites. It needs Node and Chrome. More than 500 pages become several PDFs, numbered -1, -2 and so on.' },
    { q: 'My cities', a: 'Time zones, World clock and Meeting planner share one list. Add a city in any of them. The list is saved and is part of your backup.' },
    { q: 'Are passwords and keys saved?', a: 'No. They exist only on the page, and are gone when you close or reload it. Only settings such as the length are kept.' },
    { q: 'JSON with comments', a: 'In JSON formatter, turn on Allow comments and trailing commas. The result is plain JSON, without them.' },
    { q: 'Why did my number stay text in CSV?', a: 'Values like 007 and 1.50 would lose something as numbers, so they stay text. Turn off Find numbers to keep everything as text.' },
    { q: 'Checking a token’s signature', a: 'In JWT decoder, paste the secret or the public key. A token that can be read isn’t proof of who wrote it: only the signature is.' },
    { q: 'A pattern was stopped', a: 'Some patterns take almost forever on some texts. Regex tester stops after two seconds. Look for a repeat inside a repeat, like (a+)+.' },
    { q: 'Cron with a day and a weekday', a: 'When both are set, cron runs on either one, not only when both fit. Cron expressions shows this in the next runs.' },
  ] },
  { title: 'The app', items: [
    { q: 'Working offline', a: 'A few moments after your first visit, every tool works without a connection.', open: ['Open App', 'app'] },
    { q: 'Moving to another device', a: 'Back up in Settings, and choose Restore on the other device.', open: ['Open Storage', 'storage'] },
    { q: 'Easier to see', a: 'High contrast makes text and borders stronger, in light and dark.', open: ['Open Appearance', 'appearance'] },
    { q: 'What changed in the last version?', a: 'Every version is listed in Settings.', open: ['Open Versions', 'versions'] },
  ] },
]

export function HelpDialog() {
  const { setOverlay, openSettings } = useApp()
  const [query, setQuery] = useState('')
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const match = (text: string) => words.every((w) => text.toLowerCase().includes(w))
  const topics = TOPICS.map((t) => ({ ...t, items: t.items.filter((i) => match(`${t.title} ${i.q} ${i.a}`)) })).filter((t) => t.items.length)
  const shortcuts = SHORTCUTS.filter(([k, what]) => match(`${k.join(' ')} ${what} shortcuts keyboard`))
  return (
    <Dialog title="Help" onClose={() => setOverlay(null)} className="help" wide>
      <div className="palette-input" role="search">
        <I.Search size={16} />
        <input type="search" data-autofocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help" aria-label="Search help" />
      </div>
      <div className="help-body">
        <div>
          {topics.map((t) => (
            <section key={t.title}>
              <h3 className="eyebrow">{t.title}</h3>
              {t.items.map((i) => (
                <div key={i.q} className="topic">
                  <h4>{i.q}</h4>
                  <p>{i.a}</p>
                  {i.open && <button type="button" className="text-link" onClick={() => openSettings(i.open![1])}>{i.open[0]}</button>}
                </div>
              ))}
            </section>
          ))}
        </div>
        {shortcuts.length > 0 && (
          <section>
            <h3 className="eyebrow">Shortcuts</h3>
            <dl className="shortcuts">{shortcuts.map(([k, what]) => <div key={k.join('+')}><dt>{what}</dt><dd>{k.map((x) => <Kbd key={x}>{x}</Kbd>)}</dd></div>)}</dl>
          </section>
        )}
      </div>
      <p role="status" className="muted">{!topics.length && !shortcuts.length && `Nothing in Help matches “${query}”. Try one word.`}</p>
    </Dialog>
  )
}
