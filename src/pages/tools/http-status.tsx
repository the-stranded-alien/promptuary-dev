import { useMemo } from 'react'
import * as I from '@/icons'
import { ToolPage } from '@/components/kit'
import { useDraft } from '@/lib/drafts'
import { FAMILIES, findStatus, STATUSES } from '@/lib/httpStatus'

const ID = 'http-status'
export default function HttpStatus() {
  const [q, setQ] = useDraft(ID, '')
  const shown = useMemo(() => (q.trim() ? findStatus(q) : STATUSES), [q]), families = [...new Set(shown.map((s) => Math.floor(s.code / 100)))].sort()
  return (
    <ToolPage id={ID}>
      <div className="graph-find wide-find" role="search"><I.Search size={14} /><input type="search" aria-label="Find a status code" placeholder="404, 5xx or “too many”" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="sr-only" role="status">{shown.length} codes</p>
      {families.map((f) => <section key={f} className="card" aria-label={`${f}xx`}><h2><span className="mono">{f}xx</span> {FAMILIES[f]}</h2><dl className="statuses">{shown.filter((s) => Math.floor(s.code / 100) === f).map((s) => <div key={s.code} className={s.rare ? 'is-rare' : undefined}><dt><b className="mono">{s.code}</b> {s.name}</dt><dd>{s.about}</dd></div>)}</dl></section>)}
      {!shown.length && <p className="pane-empty">No status code matches “{q}”.</p>}
    </ToolPage>
  )
}
