import { useDeferredValue, useMemo } from 'react'
import { Options, Panes, TextPane, ToolPage } from '@/components/kit'
import { Button, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { fromData, readJson, toData, writeJson } from '@/lib/json'
import { attempt, plural } from '@/lib/problem'
import { checkSchema } from '@/lib/schema'
import { toSchema } from '@/lib/types'

const ID = 'json-schema'
const DATA = '{\n  "name": "Asha",\n  "age": -4,\n  "email": "asha@example.com",\n  "plan": "gold"\n}'
const SCHEMA = '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "object",\n  "required": ["name", "country"],\n  "properties": {\n    "name": { "type": "string" },\n    "country": { "type": "string" },\n    "age": { "type": "integer", "minimum": 0 },\n    "plan": { "enum": ["free", "team"] }\n  }\n}'
export default function JsonSchema() {
  const [text, setText] = useDraft(ID, DATA), [schema, setSchema] = useDraft(`${ID}:schema`, SCHEMA)
  const a = useDeferredValue(text), b = useDeferredValue(schema)
  const one = useMemo(() => (a.trim() ? attempt(() => readJson(a)) : null), [a]), two = useMemo(() => (b.trim() ? attempt(() => readJson(b)) : null), [b])
  const result = useMemo(() => (one?.ok && two?.ok ? attempt(() => checkSchema(a, b)) : null), [a, b, one, two])
  return (
    <ToolPage id={ID}>
      <Options><Button size="sm" disabled={!one?.ok} onClick={() => { if (one?.ok) setSchema(writeJson(fromData(toSchema(toData(one.value.root))))) }}>Make a schema from the JSON</Button></Options>
      <div role="status">
        {!result ? <Notice>Paste a JSON and its schema, and the answer appears here.</Notice> : !result.ok ? <Notice tone="danger">{result.problem.message}</Notice>
          : !result.value.faults.length ? <Notice tone="success">The JSON fits the schema.</Notice>
            : <Notice tone="danger"><p><b>{plural(result.value.faults.length, 'problem')}</b></p><ul className="faults">{result.value.faults.slice(0, 100).map((f, i) => <li key={i}><b className="mono">{f.where}</b> {f.what}</li>)}</ul></Notice>}
      </div>
      <Panes>
        <TextPane label="Your JSON" value={text} onChange={setText} example={DATA} problem={one && !one.ok ? one.problem : null} placeholder="The JSON to check" />
        <TextPane label="Schema" value={schema} onChange={setSchema} example={SCHEMA} problem={two && !two.ok ? two.problem : null} placeholder="A JSON Schema" />
      </Panes>
    </ToolPage>
  )
}
