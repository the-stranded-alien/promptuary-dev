import { useMemo } from 'react'
import * as I from '@/icons'
import { ToolPage, useCopy, ValueRow } from '@/components/kit'
import { Button, Field, IconButton } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { readUrl, withPairs, type Pair } from '@/lib/url'

const ID = 'url-parser'
export default function UrlParser() {
  const copy = useCopy()
  const [text, setText] = useDraft(ID, 'https://shop.example.com/search?q=blue%20mug&page=2&sort=price#results')
  const result = useMemo(() => (text.trim() ? attempt(() => readUrl(text)) : null), [text]), u = result?.ok ? result.value : null
  const change = (pairs: Pair[]) => setText(withPairs(u!.url, pairs))
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Address">
        <Field label="Address" htmlFor="url-in" error={result && !result.ok ? result.problem.message : null} hint={u?.added ? 'No scheme was given, so https:// was added.' : 'Paste any link. Change its parts below, and it’s written again here.'}><div className="inline"><input id="url-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /><Button icon={I.Copy} disabled={!u} onClick={() => void copy(u!.url)}>Copy</Button></div></Field>
      </section>
      {u && <div className="panes">
        <section className="card" aria-label="Parts"><h2>Parts</h2><dl className="values"><ValueRow name="Scheme" value={u.scheme} /><ValueRow name="Host" value={u.host} />{u.port && <ValueRow name="Port" value={u.port} />}<ValueRow name="Path" value={u.path} />{u.hash && <ValueRow name="Hash" value={u.hash} />}{u.user && <ValueRow name="User" value={u.user} />}{u.password && <ValueRow name="Password" value={u.password} hint="Anyone who sees this link sees the password." />}</dl></section>
        <section className="card" aria-label="Query"><div className="card-head"><h2>Query</h2><Button size="sm" icon={I.Plus} onClick={() => change([...u.pairs, ['name', 'value']])}>Add</Button></div>
          {!u.pairs.length ? <p className="muted">This address has no query.</p> : <ul className="pairs">{u.pairs.map(([k, v], i) => <li key={i} className="inline"><input className="input code-input" aria-label={`Name ${i + 1}`} value={k} onChange={(e) => change(u.pairs.map((p, j) => (j === i ? [e.target.value, p[1]] : p)))} spellCheck={false} /><input className="input code-input" aria-label={`Value ${i + 1}`} value={v} onChange={(e) => change(u.pairs.map((p, j) => (j === i ? [p[0], e.target.value] : p)))} spellCheck={false} /><IconButton label={`Remove ${k}`} icon={I.X} onClick={() => change(u.pairs.filter((_p, j) => j !== i))} /></li>)}</ul>}
        </section>
      </div>}
    </ToolPage>
  )
}
