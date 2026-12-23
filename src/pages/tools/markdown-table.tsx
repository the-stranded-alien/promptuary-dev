import { useDeferredValue, useMemo } from 'react'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { useDraft } from '@/lib/drafts'
import { fromData, writeJson } from '@/lib/json'
import { readTable, writeCsv, writeMarkdown, type Align } from '@/lib/markdownTable'
import { attempt, plural } from '@/lib/problem'

const ID = 'markdown-table', TO = [['markdown', 'Markdown'], ['csv', 'CSV'], ['json', 'JSON']] as const, ALIGN = [['auto', 'As it is'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']] as const
const EXAMPLE = 'Plan,Seats,Price\nFree,1,0\nTeam,10,49\nCompany,Unlimited,199'
export default function MarkdownTable() {
  const [text, setText] = useDraft(ID, EXAMPLE), [to, setTo] = useDraft<(typeof TO)[number][0]>(`${ID}:to`, 'markdown'), [align, setAlign] = useDraft<(typeof ALIGN)[number][0]>(`${ID}:align`, 'auto'), [pad, setPad] = useDraft<boolean>(`${ID}:pad`, true)
  const later = useDeferredValue(text), read = useMemo(() => (later.trim() ? attempt(() => readTable(later)) : null), [later]), table = read?.ok ? read.value : null
  const out = useMemo(() => (!table ? '' : to === 'csv' ? writeCsv(table) : to === 'json' ? writeJson(fromData(table.rows.slice(1).map((r) => new Map(table.rows[0].map((h, i) => [h || `column ${i + 1}`, r[i] ?? '']))))) : writeMarkdown(table, { align: align === 'auto' ? undefined : (align as Align), pad })), [table, to, align, pad])
  return (
    <ToolPage id={ID}>
      <Options><Choice label="Make" value={to} options={TO} onChange={setTo} />{to === 'markdown' && <><Choice label="Align" value={align} options={ALIGN} onChange={setAlign} /><Tick label="Line up the columns" checked={pad} onChange={setPad} /></>}</Options>
      <Panes>
        <TextPane label="Your table" value={text} onChange={setText} example={EXAMPLE} placeholder="Paste cells from a spreadsheet, CSV, a JSON list or a Markdown table" problem={read && !read.ok ? read.problem : null} />
        <ResultPane label="Result" text={out} json={to === 'json'} from={ID} file={`table.${to === 'markdown' ? 'md' : to}`} empty="The table appears here." />
      </Panes>
      {table && <section className="card" aria-label="Preview"><div className="card-head"><h2>Preview</h2><p className="muted">{plural(table.rows.length - 1, 'row')}, {plural(table.rows[0].length, 'column')}, read as {table.from}</p></div><div className="table-wrap" tabIndex={0} role="region" aria-label="Preview of the table"><table className="table"><thead><tr>{table.rows[0].map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{table.rows.slice(1, 101).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={{ textAlign: align !== 'auto' ? align : table.align[j] === 'none' ? undefined : table.align[j] }}>{c}</td>)}</tr>)}</tbody></table></div></section>}
    </ToolPage>
  )
}
