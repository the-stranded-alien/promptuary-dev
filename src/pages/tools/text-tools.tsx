import { useDeferredValue, useMemo } from 'react'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { useDraft } from '@/lib/drafts'
import { formatSize } from '@/lib/files'
import { CASES, change, count, ORDERS, type TextOptions } from '@/lib/textTools'

const ID = 'text-tools', START: TextOptions = { to: 'none', order: 'none', trim: false, blank: false, repeats: false, number: false }
export default function TextTools() {
  const [text, setText] = useDraft(ID, ''), [o, setO] = useDraft<TextOptions>(`${ID}:options`, START)
  const later = useDeferredValue(text), set = (n: Partial<TextOptions>) => setO({ ...o, ...n })
  const out = useMemo(() => (later ? change(later, o) : ''), [later, o]), c = useMemo(() => count(later), [later])
  const facts: [string, string][] = [['Words', c.words.toLocaleString('en-GB')], ['Characters', c.characters.toLocaleString('en-GB')], ['Without spaces', c.noSpaces.toLocaleString('en-GB')], ['Lines', c.lines.toLocaleString('en-GB')], ['Sentences', c.sentences.toLocaleString('en-GB')], ['Size', formatSize(c.bytes)], ['Reading time', c.words ? (c.minutes < 1 ? 'Under a minute' : `${Math.round(c.minutes)} min`) : '0 min']]
  return (
    <ToolPage id={ID}>
      <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <Options>
        <Choice label="Case" value={o.to} options={CASES} onChange={(to) => set({ to })} /><Choice label="Order of lines" value={o.order} options={ORDERS} onChange={(order) => set({ order })} />
        <Tick label="Trim spaces" checked={o.trim} onChange={(trim) => set({ trim })} /><Tick label="Remove empty lines" checked={o.blank} onChange={(blank) => set({ blank })} /><Tick label="Remove repeated lines" checked={o.repeats} onChange={(repeats) => set({ repeats })} /><Tick label="Number the lines" checked={o.number} onChange={(number) => set({ number })} />
      </Options>
      <Panes>
        <TextPane label="Your text" value={text} onChange={setText} mono={false} placeholder="Paste text, names or a list" example={'user name\nEmail address\ndateOfBirth\nuser name\n\nIs active'} />
        <ResultPane label="Result" text={out} from={ID} file="text.txt" empty="Choose a case or an order above, and the result appears here." />
      </Panes>
    </ToolPage>
  )
}
