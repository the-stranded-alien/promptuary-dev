import { useDeferredValue, useMemo } from 'react'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { useDraft } from '@/lib/drafts'
import { readJson, writeJson } from '@/lib/json'
import { attempt, listText, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'json-formatter'
const EXAMPLE = '{"order":{"id":12345678901234567890,"paid":true,"total":49.90,"items":[{"sku":"A-7","qty":2},{"sku":"B-1","qty":1}],"note":null}}'
const INDENTS = [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab'], ['0', 'None (one line)']] as const

export default function JsonFormatter() {
  const [text, setText] = useDraft(ID, '')
  const [indent, setIndent] = useSaved<string>('json-indent', '2')
  const [sort, setSort] = useSaved('json-sort', false)
  const [lenient, setLenient] = useSaved('json-lenient', false)
  const later = useDeferredValue(text)
  const known = INDENTS.some(([v]) => v === indent) ? (indent as (typeof INDENTS)[number][0]) : '2'
  const result = useMemo(() => (later.trim() ? attempt(() => {
    const read = readJson(later, { lenient })
    return { ...read, text: writeJson(read.root, { indent: known === 'tab' ? '\t' : Number(known), sort }) }
  }) : null), [later, lenient, known, sort])
  const done = result?.ok ? result.value : null
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="Indent" value={known} options={INDENTS} onChange={setIndent} />
        <Tick label="Sort names A to Z" checked={sort} onChange={setSort} />
        <Tick label="Allow comments and trailing commas" checked={lenient} onChange={setLenient} />
      </Options>
      <Panes>
        <TextPane label="Your JSON" value={text} onChange={setText} placeholder="Paste JSON here, or drop a file" example={EXAMPLE} problem={result && !result.ok ? result.problem : null} />
        <ResultPane label="Result" text={done?.text ?? ''} from={ID} file="formatted.json" json
          empty={result && !result.ok ? 'Fix the mistake on the left, and the result appears here.' : 'The tidy version appears here as you type.'}
          notes={done?.repeated.length ? [`${listText(done.repeated.slice(0, 3).map((k) => `“${k}”`))} ${done.repeated.length === 1 ? 'is' : 'are'} in the same object more than once. Most programs keep only the last one.`] : []}>
          {done && <p className="pane-info">Valid JSON. {plural(done.values, 'value')}, {plural(done.depth, 'level')} deep.</p>}
        </ResultPane>
      </Panes>
    </ToolPage>
  )
}
