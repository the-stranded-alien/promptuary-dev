import { memo, useDeferredValue, useMemo, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, TextPane, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button, Notice } from '@/components/ui'
import { compare, fold, patch, type Row, type Side } from '@/lib/compare'
import { useDraft } from '@/lib/drafts'
import { readJson, writeJson } from '@/lib/json'
import { attempt, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'compare-text'
const BEFORE = 'server:\n  port: 8080\n  host: localhost\n  timeout: 30\nlogging: info\n'
const AFTER = 'server:\n  port: 8443\n  host: localhost\n  timeout: 30\n  tls: true\nlogging: debug\n'
const VIEWS = [['split', 'Side by side'], ['one', 'One column']] as const
const MOST = 1500

const Words = ({ side, tag }: { side: Omit<Side, 'line'>; tag: 'del' | 'ins' }) => {
  const Tag = tag
  return side.parts ? side.parts.map((p, i) => (p.changed ? <Tag key={i}>{p.text}</Tag> : <span key={i}>{p.text}</span>)) : (side.text || '\u00a0')
}
const SIGN = { same: '', deleted: '−', added: '+' }
const Line = ({ side, kind }: { side?: Omit<Side, 'line'> & { line?: number }; kind: 'same' | 'deleted' | 'added' }) => (
  <>
    <td className="diff-n">{side?.line}</td>
    <td className={`diff-text${side ? ` is-${kind}` : ' is-none'}`}>{side && <><span className="diff-sign">{SIGN[kind]}{kind !== 'same' && <span className="sr-only">{kind}: </span>}</span><Words side={side} tag={kind === 'added' ? 'ins' : 'del'} /></>}</td>
  </>
)

const Table = memo(function Table({ rows, split }: { rows: Row[]; split: boolean }) {
  const [open, setOpen] = useState<number[]>([])
  const [all, setAll] = useState(false)
  const lines = useMemo(() => fold(rows).flatMap((b, i): ({ fold: number; count: number } | Row)[] => (b.folded && !open.includes(i) ? [{ fold: i, count: b.rows.length }] : b.rows)), [rows, open])
  return (
    <div className="diff" role="region" aria-label="Changes" tabIndex={0}>
      <table className={split ? 'diff-split' : undefined}>
        {split && <colgroup><col className="diff-col" /><col /><col className="diff-col" /><col /></colgroup>}
        <thead><tr>{split ? <><th><span className="sr-only">Line before</span></th><th><span className="sr-only">Before</span></th><th><span className="sr-only">Line after</span></th><th><span className="sr-only">After</span></th></> : <><th><span className="sr-only">Line before</span></th><th><span className="sr-only">Line after</span></th><th><span className="sr-only">Text</span></th></>}</tr></thead>
        <tbody>
          {(all ? lines : lines.slice(0, MOST)).flatMap((r, key) => {
            if ('fold' in r) return [<tr key={key} className="diff-fold"><td colSpan={split ? 4 : 3}><button type="button" onClick={() => setOpen([...open, r.fold])}>Show {plural(r.count, 'line')} without changes</button></td></tr>]
            if (split) return [<tr key={key}><Line side={r.left} kind={r.kind === 'same' ? 'same' : 'deleted'} /><Line side={r.right} kind={r.kind === 'same' ? 'same' : 'added'} /></tr>]
            if (r.kind === 'same') return [<tr key={key}><td className="diff-n">{r.left!.line}</td><Line side={r.right} kind="same" /></tr>]
            return [
              ...(r.left ? [<tr key={`${key}l`}><td className="diff-n">{r.left.line}</td><Line side={{ ...r.left, line: undefined }} kind="deleted" /></tr>] : []),
              ...(r.right ? [<tr key={`${key}r`}><td className="diff-n" /><Line side={r.right} kind="added" /></tr>] : []),
            ]
          })}
        </tbody>
      </table>
      {!all && lines.length > MOST && <p className="diff-more"><Button size="sm" onClick={() => setAll(true)}>Show the other {(lines.length - MOST).toLocaleString('en-GB')} lines</Button></p>}
    </div>
  )
})

export default function CompareText() {
  const [before, setBefore] = useDraft(ID, '')
  const [after, setAfter] = useDraft(`${ID}:after`, '')
  const [ignoreSpace, setSpace] = useSaved('compare-space', false)
  const [ignoreCase, setCase] = useSaved('compare-case', false)
  const [view, setView] = useSaved<string>('compare-view', 'split')
  const copy = useCopy()
  const a = useDeferredValue(before), b = useDeferredValue(after)
  const both = !!a && !!b
  const result = useMemo(() => (both ? compare(a, b, { ignoreSpace, ignoreCase }) : null), [both, a, b, ignoreSpace, ignoreCase])
  const canTidy = useMemo(() => /^\s*[{[]/.test(a) && /^\s*[{[]/.test(b) && a.length + b.length < 2_000_000 && attempt(() => [readJson(a), readJson(b)]).ok, [a, b])
  const tidy = (t: string) => writeJson(readJson(t).root, { sort: true }) + '\n'
  const same = result && !result.changed && !result.added && !result.deleted
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="Show" value={view === 'one' ? 'one' : 'split'} options={VIEWS} onChange={setView} />
        <Tick label="Ignore spaces" checked={ignoreSpace} onChange={setSpace} />
        <Tick label="Ignore capitals" checked={ignoreCase} onChange={setCase} />
        <Button icon={I.Swap} disabled={!before && !after} onClick={() => { setBefore(after); setAfter(before) }}>Swap sides</Button>
        {canTidy && <Button icon={I.Braces} onClick={() => { setBefore(tidy(before)); setAfter(tidy(after)) }}>Tidy both as JSON</Button>}
      </Options>
      <div className="panes panes-short">
        <TextPane label="Before" short value={before} onChange={setBefore} placeholder="Paste the first text, or drop a file" />
        <TextPane label="After" short value={after} onChange={setAfter} placeholder="Paste the second text, or drop a file" />
      </div>
      {!before && !after && <p className="center"><Button onClick={() => { setBefore(BEFORE); setAfter(AFTER) }}>Try an example</Button></p>}
      {both && !result && <Notice tone="warning">These texts are too long and too different to compare in a few seconds. Try a part of them.</Notice>}
      {result && (
        <section className="pane-result pane pane-auto" aria-label="Differences">
          <div className="pane-head">
            <h2>Differences</h2>
            <p className="pane-count" role="status">{same ? 'None' : [result.changed && `${result.changed} changed`, result.added && `${result.added} added`, result.deleted && `${result.deleted} deleted`].filter(Boolean).join(', ')}</p>
            <div className="pane-actions"><Button size="sm" variant="primary" icon={I.Copy} disabled={!!same} onClick={() => { const p = patch(before, after); if (p) void copy(p, 'Patch copied.') }}>Copy as patch</Button></div>
          </div>
          {same ? <p className="pane-empty">{before === after ? 'The two texts are the same.' : 'The same, apart from what you chose to ignore and how lines end.'}</p> : <Table rows={result.rows} split={view !== 'one'} />}
        </section>
      )}
    </ToolPage>
  )
}
