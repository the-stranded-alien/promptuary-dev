/** The same data as an outline and as a table: real text, for reading, selecting and screen readers. */
import { useMemo, useState } from 'react'
import * as I from '@/icons'
import { isBox, plainText, sizeOf, wayText, type Source, type Way } from '@/lib/graph/model'
import { plural } from '@/lib/problem'
import { Choice, useCopy } from './kit'
import { Button, IconButton } from './ui'

const STEP = 100
function Branch({ name, node, way, open: first }: { name: string; node: Source; way: Way; open: boolean }) {
  const [open, setOpen] = useState(first), [most, setMost] = useState(STEP)
  const copy = useCopy()
  if (!isBox(node)) return <li className="outline-line"><span className="outline-key mono">{name}</span><span className={`mono tok-${node.type === 'string' ? 'string' : node.type === 'number' ? 'number' : 'word'}`}>{plainText(node) || '""'}</span><IconButton label={`Copy the path of ${name}`} icon={I.Copy} size={12} onClick={() => void copy(wayText(way), 'Path copied.')} /></li>
  const n = sizeOf(node), kids: [string | number, Source][] = !open ? [] : node.type === 'object' ? node.entries.slice(0, most).map((e) => [e.key, e.value]) : node.items.slice(0, most).map((x, i) => [i, x])
  return (
    <li>
      <button type="button" className="outline-open" aria-expanded={open} disabled={!n} onClick={() => setOpen(!open)}><I.ChevronRight size={12} className="sidebar-chevron" /><span className="outline-key mono">{name}</span><span className="muted">{node.type === 'object' ? plural(n, 'name') : plural(n, 'item')}</span></button>
      {open && n > 0 && <ul className="outline-list">{kids.map(([k, v], i) => <Branch key={i} name={String(k)} node={v} way={[...way, k]} open={false} />)}{n > most && <li><Button size="sm" variant="ghost" onClick={() => setMost(most + STEP * 5)}>Show more ({(n - most).toLocaleString('en-GB')} left)</Button></li>}</ul>}
    </li>
  )
}
export const Outline = ({ root, name }: { root: Source; name: string }) => <div className="outline"><ul className="outline-list"><Branch name={name} node={root} way={[]} open /></ul></div>

type List = { way: Way; items: Source[] }
function lists(root: Source): List[] {
  const out: List[] = [], queue: { n: Source; way: Way }[] = [{ n: root, way: [] }]
  for (let at = 0; at < queue.length && at < 20_000 && out.length < 40; at++) {
    const { n, way } = queue[at]
    if (n.type === 'array') { if (n.items.length && n.items.every((x) => x.type === 'object')) out.push({ way, items: n.items }); n.items.slice(0, 20).forEach((x, i) => { if (isBox(x)) queue.push({ n: x, way: [...way, i] }) }) } else if (n.type === 'object') for (const e of n.entries.slice(0, 200)) if (isBox(e.value)) queue.push({ n: e.value, way: [...way, e.key] })
  }
  return out.sort((a, b) => b.items.length - a.items.length)
}
export function TableView({ root }: { root: Source }) {
  const all = useMemo(() => { const l = lists(root); return l.length ? l : [{ way: [], items: [root] }] }, [root])
  const [which, setWhich] = useState('0'), [most, setMost] = useState(STEP)
  const at = all[Number(which)] ? Number(which) : 0, { items } = all[at]
  const columns = useMemo(() => { const c = new Set<string>(); for (const x of items.slice(0, 500)) if (x.type === 'object') for (const e of x.entries) c.add(e.key); return [...c].slice(0, 60) }, [items])
  return (
    <div className="data-table">
      <div className="data-table-head">
        {all.length > 1 && <Choice label="List" value={String(at)} options={all.map((l, i) => [String(i), `${wayText(l.way)} (${l.items.length.toLocaleString('en-GB')})`] as const)} onChange={(v) => { setWhich(v); setMost(STEP) }} />}
        <p className="muted">{plural(items.length, 'row')}, {plural(columns.length, 'column')}</p>
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
        <table className="table"><thead><tr><th scope="col">#</th>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{items.slice(0, most).map((x, i) => { const m = new Map(x.type === 'object' ? x.entries.map((e) => [e.key, e.value]) : []); return <tr key={i}><td className="muted">{i + 1}</td>{columns.map((c) => { const v = m.get(c); return <td key={c} className={v ? `mono tok-${isBox(v) ? 'box' : v.type === 'string' ? 'plain' : v.type === 'number' ? 'number' : 'word'}` : undefined}>{v ? plainText(v).slice(0, 200) : ''}</td> })}</tr> })}</tbody></table>
        {items.length > most && <div className="diff-more"><Button size="sm" onClick={() => setMost(most + STEP * 3)}>Show more</Button></div>}
      </div>
    </div>
  )
}
