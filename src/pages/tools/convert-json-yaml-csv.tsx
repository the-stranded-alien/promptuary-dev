import { useDeferredValue, useMemo } from 'react'
import * as I from '@/icons'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { Button } from '@/components/ui'
import { convert, type ConvertOptions, type Format } from '@/lib/convert'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'convert-json-yaml-csv'
const FORMATS = [['json', 'JSON'], ['yaml', 'YAML'], ['csv', 'CSV']] as const
const NAME = Object.fromEntries(FORMATS) as Record<Format, string>
const DELIMITERS = [['auto', 'Automatic'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab']] as const
const EXAMPLES: Record<Format, string> = {
  json: '[\n  { "name": "Asha", "city": "Pune", "active": true },\n  { "name": "Tom", "city": "Leeds", "active": false }\n]\n',
  yaml: '- name: Asha\n  city: Pune\n  active: true\n- name: Tom\n  city: Leeds\n  active: false\n',
  csv: 'name,city,active\nAsha,Pune,true\nTom,Leeds,false\n',
}
const known = <T extends string>(v: string, options: readonly (readonly [T, string])[]) => options.find(([x]) => x === v)?.[0] ?? options[0][0]

export default function Convert() {
  const [text, setText] = useDraft(ID, '')
  const [savedFrom, setFrom] = useSaved<string>('convert-from', 'json')
  const [savedTo, setTo] = useSaved<string>('convert-to', 'yaml')
  const [header, setHeader] = useSaved('convert-header', true)
  const [types, setTypes] = useSaved('convert-types', true)
  const [savedDelimiter, setDelimiter] = useSaved<string>('convert-delimiter', 'auto')
  const from = known(savedFrom, FORMATS), to = known(savedTo, FORMATS), delimiter = known<ConvertOptions['delimiter']>(savedDelimiter, DELIMITERS)
  const later = useDeferredValue(text)
  const result = useMemo(() => (later.trim() ? attempt(() => convert(later, from, to, { header, types, delimiter })) : null), [later, from, to, header, types, delimiter])
  const done = result?.ok ? result.value : null
  const csv = from === 'csv' || to === 'csv'
  const swap = () => { setFrom(to); setTo(from); if (done) setText(done.text) }
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="From" value={from} options={FORMATS} onChange={(v) => { if (v === to) setTo(from); setFrom(v) }} />
        <Button icon={I.Swap} onClick={swap}>Swap</Button>
        <Choice label="To" value={to} options={FORMATS} onChange={(v) => { if (v === from) setFrom(to); setTo(v) }} />
        {csv && <Choice label="Separator" value={delimiter} options={DELIMITERS} onChange={setDelimiter} />}
        {csv && <Tick label="First row has names" checked={header} onChange={setHeader} />}
        {from === 'csv' && <Tick label="Find numbers" checked={types} onChange={setTypes} />}
      </Options>
      <Panes>
        <TextPane label={`Your ${NAME[from]}`} value={text} onChange={setText} placeholder={`Paste ${NAME[from]} here, or drop a file`} example={EXAMPLES[from]} problem={result && !result.ok ? result.problem : null} />
        <ResultPane label={NAME[to]} text={done?.text ?? ''} from={ID} file={`converted.${to}`} json={to === 'json'} notes={done?.notes}
          empty={result && !result.ok ? `Fix the ${NAME[from]} on the left, and the result appears here.` : `The ${NAME[to]} appears here as you type.`} />
      </Panes>
    </ToolPage>
  )
}
