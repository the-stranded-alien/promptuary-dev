import { useDeferredValue, useMemo } from 'react'
import { Options, Panes, ResultPane, TextPane, ToolPage } from '@/components/kit'
import { Button, Field } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { matchesText, queryJson } from '@/lib/jsonPath'
import { attempt, plural } from '@/lib/problem'

const ID = 'json-path'
const EXAMPLE = '{\n  "books": [\n    { "title": "Dune", "price": 8.5, "tags": ["sci-fi"] },\n    { "title": "Emma", "price": 5, "tags": ["classic"] },\n    { "title": "Beloved", "price": 11, "tags": ["classic", "award"] }\n  ]\n}'
const TRY = [['$.books[*].title', 'Every title'], ['$.books[?@.price < 10]', 'Under 10'], ['$.books[-1]', 'The last'], ['$..tags[*]', 'All tags, at any depth']]
export default function JsonPath() {
  const [text, setText] = useDraft(ID, EXAMPLE), [path, setPath] = useDraft(`${ID}:path`, '$.books[?@.price < 10].title')
  const later = useDeferredValue(text)
  const result = useMemo(() => (later.trim() && path.trim() ? attempt(() => queryJson(later, path.trim())) : null), [later, path])
  const problem = result && !result.ok ? result.problem : null, found = result?.ok ? result.value : null
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Path">
        <Field label="JSONPath" htmlFor="jp" error={problem && problem.line === undefined ? problem.message : null} hint="$ is the whole JSON, .name goes in, [*] takes all, and [?@.price < 10] filters."><input id="jp" className="input code-input" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" aria-invalid={!!problem || undefined} /></Field>
        <Options>{TRY.map(([p, n]) => <Button key={p} size="sm" onClick={() => setPath(p)}>{n}</Button>)}</Options>
      </section>
      <Panes>
        <TextPane label="Your JSON" value={text} onChange={setText} example={EXAMPLE} placeholder="Paste JSON here" problem={problem?.line !== undefined ? problem : null} />
        <ResultPane label="Matches" text={found ? matchesText(found) : ''} json from={ID} file="matches.json" empty={found ? 'Nothing matches this path.' : 'Matches appear here.'}>
          {found && found.length > 0 && <details className="paths"><summary>{plural(found.length, 'match', 'matches')}. Show where they are</summary><ul className="mono">{found.slice(0, 200).map((m) => <li key={m.path}>{m.path}</li>)}</ul></details>}
        </ResultPane>
      </Panes>
    </ToolPage>
  )
}
