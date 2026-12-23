import { useEffect, useMemo, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, ToolPage, ValueRow } from '@/components/kit'
import { Button, Field } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'
import { isoIn, localZone, longIn, readTime, relative, week, zones, type Unit } from '@/lib/time'

const ID = 'unix-timestamp'
const UNITS = [['auto', 'Automatic'], ['s', 'Seconds'], ['ms', 'Milliseconds'], ['us', 'Microseconds'], ['ns', 'Nanoseconds']] as const

export default function Timestamps() {
  const [text, setText] = useDraft(ID, '')
  const [unit, setUnit] = useDraft<Unit>(`${ID}:unit`, 'auto')
  const [savedZone, setZone] = useSaved('time-zone', '')
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const list = useMemo(() => zones(), []), here = localZone()
  const zone = list.includes(savedZone) ? savedZone : ''
  const result = useMemo(() => (text.trim() ? attempt(() => readTime(text, unit)) : null), [text, unit])
  const ms = result === null ? now : result.ok ? result.value.ms : null
  const seconds = ms === null ? '' : String(Math.floor(ms / 1000))
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Time to read">
        <Field label="Timestamp or date" htmlFor="time-in" error={result && !result.ok ? result.problem.message : null} hint={result?.ok ? `Read as ${result.value.readAs}.` : 'Empty shows the time now. Try 1766448000 or 2026-12-23 09:30.'}>
          <div className="inline"><input id="time-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /><Button icon={I.Clock} onClick={() => setText(String(Math.floor(Date.now() / 1000)))}>Now</Button></div>
        </Field>
        <Options>
          <Choice label="The number is in" value={unit} options={UNITS} onChange={setUnit} />
          <Choice label="Also show" value={zone} options={[['', 'No other zone'], ...list.map((z) => [z, z.replaceAll('_', ' ')] as const)]} onChange={setZone} />
        </Options>
      </section>
      <section className="card" aria-label="The same time, written other ways">
        <div className="card-head"><h2>{result === null ? 'Now' : 'The same time'}</h2>{ms !== null && result !== null && <p className="muted">{relative(ms, now)}</p>}</div>
        {ms === null ? <p className="pane-empty">Fix the time above to see it here.</p> : (
          <dl className="values">
            <ValueRow name="Unix seconds" value={seconds} />
            <ValueRow name="Unix milliseconds" value={String(ms)} />
            <ValueRow name="UTC" value={isoIn(ms, 'UTC')} hint={longIn(ms, 'UTC')} />
            <ValueRow name="Your time" value={isoIn(ms, here)} hint={`${longIn(ms, here)}, ${here.replaceAll('_', ' ')}`} />
            {zone && <ValueRow name={zone.replaceAll('_', ' ')} value={isoIn(ms, zone)} hint={longIn(ms, zone)} />}
            <ValueRow name="Week" value={week(ms, here)} hint="ISO week, starting on Monday" />
          </dl>
        )}
      </section>
    </ToolPage>
  )
}
