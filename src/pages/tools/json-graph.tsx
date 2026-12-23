import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import * as I from '@/icons'
import { GraphView } from '@/components/graph'
import { Choice, TextPane, ToolPage, useCopy } from '@/components/kit'
import { Outline, TableView } from '@/components/outline'
import { Button, IconButton, Segmented } from '@/components/ui'
import { useApp } from '@/context/App'
import { useDraft } from '@/lib/drafts'
import { MOST_CARDS } from '@/lib/graph/explorer'
import { countValues, isBox, plainText, put, search, sizeOf, valueAt, wayText, type Card, type Way } from '@/lib/graph/model'
import { DATA_FORMATS, FORMAT_NAMES, guessFormat, readData, type DataFormat } from '@/lib/graph/read'
import { useExplorer } from '@/lib/graph/useExplorer'
import { readJson, writeJson, type JsonNode } from '@/lib/json'
import { attempt, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'json-graph', HUGE = 1_000_000
const EXAMPLE = JSON.stringify({
  shop: 'Corner Bakery', open: true, rating: 4.8, brand: { colour: '#E8590C', accent: '#0CA678' },
  owner: { name: 'Meera Iyer', email: 'meera@example.com', address: { street: '12 Lake Road', city: 'Pune', postcode: '411001' } },
  hours: { weekdays: '07:30 to 19:00', weekends: '08:00 to 16:00' },
  menu: [
    { name: 'Sourdough loaf', price: 6.5, vegan: true, tags: ['bread', 'daily'], stock: { left: 14, baked: '05:40' } },
    { name: 'Cardamom bun', price: 3.2, vegan: false, tags: ['pastry', 'sweet'], stock: { left: 0, baked: '06:15' } },
    { name: 'Filter coffee', price: 2.4, vegan: true, tags: ['drink'], options: { milk: ['oat', 'dairy'], sizes: ['small', 'large'] } },
  ],
  orders: [{ id: 1041, customer: 'Ade', total: 9.7, paid: true, items: [{ name: 'Sourdough loaf', quantity: 1 }, { name: 'Cardamom bun', quantity: 1 }] }, { id: 1042, customer: 'Lin', total: 2.4, paid: false, note: null }],
}, null, 2)

/** What someone typed as a new value. Text stays text; anything else can become a number, true or null. */
const typed = (text: string, was: JsonNode): JsonNode => { if (was.type !== 'string') { const r = attempt(() => readJson(text).root); if (r.ok) return r.value } return { type: 'string', raw: JSON.stringify(text) } }

function Details({ node, way, canEdit, editing, onEdit, onClose, onChange, onRemove }: {
  node: JsonNode; way: Way; canEdit: boolean; editing: boolean; onEdit: (on: boolean) => void; onClose: () => void; onChange: (name: string | null, value: JsonNode) => void; onRemove: () => void
}) {
  const copy = useCopy()
  const last = way.at(-1), text = useMemo(() => (isBox(node) ? writeJson(node) : plainText(node)), [node])
  const [name, setName] = useState(String(last ?? '')), [value, setValue] = useState(text)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (editing) (field.current ?? document.getElementById('graph-name'))?.focus() }, [editing])
  const plain = !isBox(node)
  return (
    <section className="graph-details" aria-label="Selected" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); if (editing) onEdit(false); else onClose() } }}>
      <div className="graph-details-head"><h2 className="mono">{last === undefined ? 'Everything' : String(last)}</h2><IconButton label="Close details" icon={I.X} size={14} onClick={onClose} /></div>
      <button type="button" className="path-copy mono" aria-label={`Copy path ${wayText(way)}`} onClick={() => void copy(wayText(way), 'Path copied.')}><span>{wayText(way)}</span><I.Copy size={12} /></button>
      {editing ? (
        <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); onChange(typeof last === 'string' && name !== last ? name : null, plain ? typed(value, node) : node) }}>
          {typeof last === 'string' && <label className="stack-sm"><span className="field-label">Name</span><input id="graph-name" className="input code-input" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} autoComplete="off" /></label>}
          {plain && <label className="stack-sm"><span className="field-label">Value</span><textarea ref={field} className="input code-input" rows={Math.min(6, Math.max(1, Math.ceil(value.length / 32)))} value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit() } }} /></label>}
          <div className="inline"><Button size="sm" variant="primary" type="submit">Save</Button><Button size="sm" variant="ghost" onClick={() => onEdit(false)}>Cancel</Button></div>
        </form>
      ) : (
        <>
          <pre className="graph-value mono" tabIndex={0} aria-label="Value">{text.length > 3000 ? `${text.slice(0, 3000)}…` : text || '""'}</pre>
          <div className="graph-details-foot">
            <Button size="sm" icon={I.Copy} onClick={() => void copy(text, 'Value copied.')}>Copy</Button>
            {canEdit && (plain || typeof last === 'string') && <Button size="sm" icon={I.Edit} onClick={() => onEdit(true)}>{plain ? 'Edit' : 'Rename'}</Button>}
            {canEdit && last !== undefined && <IconButton label="Delete" icon={I.Trash} danger onClick={onRemove} />}
          </div>
        </>
      )}
    </section>
  )
}

export default function JsonGraph() {
  const { toast } = useApp()
  const [text, setText] = useDraft(ID, EXAMPLE)
  const [format, setFormat] = useDraft<DataFormat | 'auto'>(`${ID}:format`, 'auto')
  const [view, setView] = useDraft<'graph' | 'tree' | 'table'>(`${ID}:view`, 'graph')
  const [down, setDown] = useSaved('graph-down', false)
  const [side, setSide] = useSaved('graph-text', true)
  const [query, setQuery] = useState(''), [hit, setHit] = useState(-1)
  const [editing, setEditing] = useState(false)
  const later = useDeferredValue(text), find = useDeferredValue(query)
  const kind = useMemo(() => (format === 'auto' ? guessFormat(later) : format), [later, format])
  const result = useMemo(() => (later.trim() ? attempt(() => { const root = readData(later, kind); return { root, ...countValues(root) } }) : null), [later, kind])
  // While someone types, a mistake in the text leaves the last good graph in place
  const [good, setGood] = useState(result?.ok ? result.value : null)
  if (result?.ok && good !== result.value) setGood(result.value)
  if (!result && good) setGood(null)
  const { explorer, now } = useExplorer(good?.root ?? null, 'Start', { down })
  const hits = useMemo(() => (good && find.trim() ? search(good.root, find.trim()) : []), [good, find])
  const go = (n: number) => {
    // Enter can come before the search has caught up with the typing
    const list = find === query ? hits : good && query.trim() ? search(good.root, query.trim()) : []
    if (!list.length || !explorer) return
    const i = (n + list.length) % list.length
    setHit(i); setView('graph'); setEditing(false); explorer.goTo(list[i].way)
  }
  const pick = (c: Card | null, r: number) => { setEditing(false); explorer!.pick(c, r) }
  const way = explorer && now?.selected ? explorer.way() : null, node = good && way ? valueAt(good.root, way) : null
  const canEdit = kind === 'json' && !!result?.ok
  const change = (root: JsonNode, said: string) => { const before = text; setText(writeJson(root)); setEditing(false); toast(said, { action: { label: 'Undo', run: () => setText(before) } }) }
  const openAll = () => { const n = explorer!.openAll(); if (n >= MOST_CARDS * 0.95) toast(`Opened the first ${n.toLocaleString('en-GB')} cards. Open others where you need them.`) }
  return (
    <ToolPage id={ID}>
      <div className="graph-bar">
        <Segmented hideLabel label="View" value={view} onChange={setView} options={[{ value: 'graph', label: 'Graph' }, { value: 'tree', label: 'Outline' }, { value: 'table', label: 'Table' }]} />
        <Choice label="Format" value={format} options={DATA_FORMATS} onChange={setFormat} />
        <div className="graph-find" role="search">
          <I.Search size={14} />
          <input type="search" aria-label="Find a name or value" placeholder="Find a name or value" value={query} onChange={(e) => { setQuery(e.target.value); setHit(-1) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(hit < 0 ? 0 : hit + (e.shiftKey ? -1 : 1)) } }} />
          {find.trim() && <span className="muted" role="status">{hits.length ? `${hit >= 0 ? `${hit + 1} of ` : ''}${hits.length === 1000 ? '1,000+' : hits.length.toLocaleString('en-GB')}` : 'None'}</span>}
          {hits.length > 0 && <><IconButton label="Previous" icon={I.Up} size={14} onClick={() => go(hit < 0 ? -1 : hit - 1)} /><IconButton label="Next" icon={I.ChevronDown} size={14} onClick={() => go(hit + 1)} /></>}
        </div>
        <Button size="sm" variant="ghost" icon={I.FileText} aria-pressed={side} onClick={() => setSide(!side)}>{side ? 'Hide text' : 'Show text'}</Button>
      </div>
      <div className={`graph-page${side ? '' : ' is-wide'}`}>
        {side && <TextPane label="Your data" value={text} onChange={setText} most={HUGE} limit={200} placeholder="Paste JSON, JSON Lines, YAML, XML or CSV, or drop a file" example={EXAMPLE} problem={result && !result.ok ? result.problem : null} />}
        <section className="graph-side" aria-label={view === 'graph' ? 'Graph' : view === 'tree' ? 'Outline' : 'Table'}>
          {!good || !explorer || !now ? <div className="graph graph-none"><p className="pane-empty">{result && !result.ok ? 'Fix the mistake in the text, and the graph appears here.' : 'The graph appears here as soon as there’s data.'}</p></div>
            : view === 'tree' ? <Outline key={good.values} root={good.root} name="Start" /> : view === 'table' ? <TableView root={good.root} />
              : (
                <GraphView now={now} name="Graph of your data" file="graph" onPick={pick} onToggle={(c, r) => explorer.toggle(c, r)} onMore={(c) => explorer.more(c)} onEdit={canEdit ? (c, r) => { explorer.pick(c, r); if (r >= 0 && c.rows[r]?.node) setEditing(true) } : undefined}
                  tools={<><Button size="sm" onClick={openAll}>Open all</Button><Button size="sm" onClick={() => explorer.foldAll()}>Fold all</Button><IconButton label={down ? 'Draw from left to right' : 'Draw from top to bottom'} icon={I.Flow} className={down ? '' : 'is-turned'} onClick={() => { setDown(!down); explorer.turn(!down) }} /></>}>
                  {node && way && <Details key={wayText(way)} node={node} way={way} canEdit={canEdit} editing={editing} onEdit={setEditing} onClose={() => pick(null, -1)}
                    onChange={(name, value) => change(put(good.root, way, value, name ?? undefined), 'Changed.')} onRemove={() => { change(put(good.root, way, null), 'Deleted.'); explorer.pick(null) }} />}
                </GraphView>
              )}
          {good && <p className="graph-foot muted">{FORMAT_NAMES[kind]}. {isBox(good.root) ? plural(sizeOf(good.root), good.root.type === 'array' ? 'item' : 'name') : 'One value'} at the start, {plural(good.boxes, 'object and list', 'objects and lists')}, {plural(good.values, 'value')}.{canEdit && view === 'graph' ? ' Double-click a value to change it.' : ''}</p>}
        </section>
      </div>
    </ToolPage>
  )
}
