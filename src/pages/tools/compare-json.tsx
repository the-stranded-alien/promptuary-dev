import { useDeferredValue, useMemo, useState } from 'react'
import * as I from '@/icons'
import { GraphView } from '@/components/graph'
import { TextPane, ToolPage } from '@/components/kit'
import { Button, IconButton } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { compareTrees } from '@/lib/graph/diff'
import { changes } from '@/lib/graph/model'
import { guessFormat, readData } from '@/lib/graph/read'
import { useExplorer } from '@/lib/graph/useExplorer'
import { attempt, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'compare-json'
const show = (v: unknown) => JSON.stringify(v, null, 2)
const BEFORE = show({ name: 'checkout-service', version: '2.3.0', replicas: 2, image: { repository: 'shop/checkout', tag: '2.3.0' }, env: [{ name: 'LOG_LEVEL', value: 'debug' }, { name: 'CURRENCY', value: 'EUR' }, { name: 'LEGACY_TAX', value: 'on' }], limits: { cpu: '500m', memory: '256Mi' } })
const AFTER = show({ name: 'checkout-service', version: '2.4.0', replicas: 4, image: { repository: 'shop/checkout', tag: '2.4.0' }, env: [{ name: 'LOG_LEVEL', value: 'info' }, { name: 'CURRENCY', value: 'EUR' }, { name: 'FEATURE_GIFTS', value: 'on' }], limits: { cpu: '500m', memory: '512Mi' }, health: { path: '/ready', every: 10 } })
const read = (text: string) => (text.trim() ? attempt(() => readData(text, guessFormat(text))) : null)

export default function CompareJson() {
  const [before, setBefore] = useDraft(ID, BEFORE), [after, setAfter] = useDraft(`${ID}:after`, AFTER)
  const [texts, setTexts] = useSaved('compare-json-text', true)
  const [at, setAt] = useState(-1)
  const a = useDeferredValue(before), b = useDeferredValue(after)
  const left = useMemo(() => read(a), [a]), right = useMemo(() => read(b), [b])
  const both = useMemo(() => (left?.ok && right?.ok ? compareTrees(left.value, right.value) : null), [left, right])
  const { explorer, now } = useExplorer(both?.root ?? null, 'Start', { down: false, changed: true })
  const list = useMemo(() => (both ? changes(both.root) : []), [both])
  const go = (n: number) => { if (!list.length) return; const i = (n + list.length) % list.length; setAt(i); explorer!.goTo(list[i]) }
  const t = both?.totals, total = t ? t.added + t.deleted + t.changed : 0
  return (
    <ToolPage id={ID}>
      <div className="graph-bar">
        <p className="diff-key" role="status">{!t ? 'Paste both versions to compare them.' : !total ? <b>No differences. The order of names doesn’t count.</b> : <><span className="key-changed">{plural(t.changed, 'value')} changed</span><span className="key-added">{t.added.toLocaleString('en-GB')} added</span><span className="key-deleted">{t.deleted.toLocaleString('en-GB')} deleted</span></>}</p>
        {total > 0 && <div className="inline"><IconButton label="Previous change" icon={I.Up} onClick={() => go(at < 0 ? -1 : at - 1)} /><IconButton label="Next change" icon={I.ChevronDown} onClick={() => go(at + 1)} /></div>}
        <Button size="sm" variant="ghost" icon={I.Swap} onClick={() => { setBefore(after); setAfter(before) }}>Swap</Button>
        <Button size="sm" variant="ghost" className="flush" icon={I.FileText} aria-pressed={texts} onClick={() => setTexts(!texts)}>{texts ? 'Hide text' : 'Show text'}</Button>
      </div>
      {texts && <div className="panes"><TextPane short label="Before" value={before} onChange={(v) => { setBefore(v); setAt(-1) }} example={BEFORE} limit={100} most={1_000_000} placeholder="JSON, YAML, XML or CSV" problem={left && !left.ok ? left.problem : null} /><TextPane short label="After" value={after} onChange={(v) => { setAfter(v); setAt(-1) }} example={AFTER} limit={100} most={1_000_000} placeholder="The newer version" problem={right && !right.ok ? right.problem : null} /></div>}
      {explorer && now ? (
        <GraphView now={now} name="Graph of what changed" file="changes" onPick={(c, r) => explorer.pick(c, r)} onToggle={(c, r) => explorer.toggle(c, r)} onMore={(c) => explorer.more(c)} tools={<Button size="sm" onClick={() => explorer.openAll()}>Open all</Button>} />
      ) : <div className="graph graph-none"><p className="pane-empty">The two versions appear here as one graph, with the changes in colour.</p></div>}
    </ToolPage>
  )
}
