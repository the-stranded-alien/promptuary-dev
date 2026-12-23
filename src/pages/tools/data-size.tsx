import { useMemo } from 'react'
import { ToolPage, ValueRow } from '@/components/kit'
import { Field } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { duration, readSize, tidyNumber, UNITS } from '@/lib/numbers'
import { attempt } from '@/lib/problem'

const ID = 'data-size', SPEEDS: [string, number][] = [['10 Mbps', 1.25e6], ['50 Mbps', 6.25e6], ['100 Mbps', 12.5e6], ['1 Gbps', 125e6], ['10 Gbps', 1.25e9]]
export default function DataSize() {
  const [text, setText] = useDraft(ID, '4.7 GB'), [speed, setSpeed] = useDraft(`${ID}:speed`, '')
  const result = useMemo(() => (text.trim() ? attempt(() => readSize(text)) : null), [text]), own = useMemo(() => (speed.trim() ? attempt(() => readSize(speed)) : null), [speed]), bytes = result?.ok ? result.value : null
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Size"><Field label="Size" htmlFor="ds-in" error={result && !result.ok ? result.problem.message : null} hint="Such as 4.7 GB, 512 KiB or 800 Mbit. A number alone is bytes. A small b means bits."><input id="ds-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" /></Field></section>
      {bytes === null ? <p className="pane-empty">Type a size to see it in every unit.</p> : <div className="panes">
        <section className="card" aria-label="In every unit"><h2>In every unit</h2><p className="muted">KB, MB and GB count in thousands, as on a disk’s box. KiB, MiB and GiB count in 1,024s, as in memory.</p><dl className="values">{UNITS.map(([short, name, size]) => <ValueRow key={short} name={name} value={`${tidyNumber(bytes / size)} ${short}`} />)}</dl></section>
        <section className="card" aria-label="Time to download"><h2>Time to download</h2><dl className="values">{SPEEDS.map(([name, per]) => <ValueRow key={name} name={name} value={duration(bytes / per)} />)}{own?.ok && own.value > 0 && <ValueRow name="Yours" value={duration(bytes / own.value)} />}</dl><Field label="Your speed" htmlFor="ds-speed" error={own && !own.ok ? own.problem.message : null} hint="Such as 300 Mbps. Real downloads are often a little slower."><input id="ds-speed" className="input code-input" value={speed} onChange={(e) => setSpeed(e.target.value)} autoComplete="off" /></Field></section>
      </div>}
    </ToolPage>
  )
}
