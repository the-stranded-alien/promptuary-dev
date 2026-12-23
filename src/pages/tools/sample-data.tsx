import { useState } from 'react'
import * as I from '@/icons'
import { Choice, NumberField, oneOf, Options, ResultPane, Tick, ToolPage } from '@/components/kit'
import { Button } from '@/components/ui'
import { COLUMNS, lorem, records, writeRecords, type Column } from '@/lib/sample'
import { useSaved } from '@/lib/store'

const KINDS = [['json', 'People, as JSON'], ['csv', 'People, as CSV'], ['sql', 'People, as SQL'], ['paragraphs', 'Text in paragraphs'], ['sentences', 'Sentences'], ['words', 'Words']] as const
export default function SampleData() {
  const [k, setKind] = useSaved<string>('sample-kind', 'json'), [count, setCount] = useSaved('sample-count', 10), [cols, setCols] = useSaved<string[]>('sample-columns', ['id', 'name', 'email', 'city', 'date']), [classic, setClassic] = useSaved('sample-classic', true)
  const kind = oneOf(KINDS, k), people = kind === 'json' || kind === 'csv' || kind === 'sql', n = Math.min(people ? 5000 : 500, Math.max(1, Math.round(count))), columns = COLUMNS.map(([c]) => c).filter((c) => cols.includes(c)) as Column[]
  const setup = JSON.stringify([kind, n, columns, classic]), make = () => ({ setup, text: people ? (columns.length ? writeRecords(records(columns, n), kind) : '') : lorem(kind, n, classic) })
  const [made, setMade] = useState(make)
  if (made.setup !== setup) setMade(make())
  return (
    <ToolPage id="sample-data">
      <Options><Choice label="Make" value={kind} options={KINDS} onChange={setKind} /><NumberField label="How many" min={1} max={people ? 5000 : 500} value={n} onChange={setCount} />{!people && <Tick label="Start with “Lorem ipsum”" checked={classic} onChange={setClassic} />}<Button icon={I.Refresh} onClick={() => setMade(make())}>Make another</Button></Options>
      {people && <fieldset className="options columns"><legend className="sr-only">Columns</legend>{COLUMNS.map(([c, name]) => <Tick key={c} label={name} checked={cols.includes(c)} onChange={(on) => setCols((l) => (on ? [...l, c] : l.filter((x) => x !== c)))} />)}</fieldset>}
      <ResultPane label="Sample" text={made.text} json={kind === 'json'} from="sample-data" file={people ? `people.${kind}` : 'sample.txt'} empty="Choose at least one column." />
      {people && <p className="field-hint">The people are made up. Their addresses end in example.com and their phone numbers are kept for fiction, so nobody gets a message by mistake.</p>}
    </ToolPage>
  )
}
