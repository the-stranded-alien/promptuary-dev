import { useMemo } from 'react'
import { Choice, NumberField, oneOf, Options, Tick, ToolPage, ValueRow } from '@/components/kit'
import { Field, Notice } from '@/components/ui'
import { between, dayFacts, longDate, move, readDate, type Step, type Weekend } from '@/lib/dates'
import { useDraft } from '@/lib/drafts'
import { localDate } from '@/lib/platform'
import { attempt, plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'date-calculator', ENDS = [['sat-sun', 'Saturday and Sunday'], ['fri-sat', 'Friday and Saturday'], ['sun', 'Sunday only'], ['none', 'None']] as const, WAYS = [['1', 'Add'], ['-1', 'Take away']] as const
export default function DateCalculator() {
  const [a, setA] = useDraft(ID, localDate()), [b, setB] = useDraft(`${ID}:to`, `${Number(localDate().slice(0, 4)) + 1}-01-01`), [both, setBoth] = useDraft<boolean>(`${ID}:both`, false)
  const [savedEnd, setEnd] = useSaved<string>('date-weekend', 'sat-sun'), weekend: Weekend = oneOf(ENDS, savedEnd)
  const [base, setBase] = useDraft(`${ID}:base`, localDate()), [way, setWay] = useDraft<'1' | '-1'>(`${ID}:way`, '1'), [by, setBy] = useDraft<Step>(`${ID}:by`, { years: 0, months: 0, weeks: 0, days: 30, workdays: 0 })
  const gap = useMemo(() => attempt(() => between(a, b, { both, weekend })), [a, b, both, weekend]), moved = useMemo(() => attempt(() => { const date = move(base, by, way === '1' ? 1 : -1, weekend); return { date, ...dayFacts(date) } }), [base, by, way, weekend])
  const g = gap.ok ? gap.value : null, parts = g ? [g.years && plural(g.years, 'year'), g.months && plural(g.months, 'month'), (g.rest || (!g.years && !g.months)) && plural(g.rest, 'day')].filter(Boolean).join(', ') : ''
  return (
    <ToolPage id={ID}>
      <Options><Choice label="Weekend" value={weekend} options={ENDS} onChange={setEnd} /></Options>
      <div className="panes">
        <section className="card" aria-label="Between two dates"><h2>Between two dates</h2>
          <div className="time-from"><Field label="From" htmlFor="d-a"><input id="d-a" type="date" className="input" value={a} onChange={(e) => setA(e.target.value)} /></Field><Field label="To" htmlFor="d-b"><input id="d-b" type="date" className="input" value={b} onChange={(e) => setB(e.target.value)} /></Field></div>
          <Tick label="Count both days" checked={both} onChange={setBoth} />
          {!g ? <p className="muted" role="status">Choose both dates.</p> : <><p className="big-answer" role="status">{plural(g.days, 'day')}</p>{g.backwards && <Notice>The second date is before the first.</Notice>}<dl className="values"><ValueRow name="Working days" value={g.workdays.toLocaleString('en-GB')} hint="Public holidays aren’t taken out." /><ValueRow name="By the calendar" value={parts} /><ValueRow name="In weeks" value={g.days % 7 ? `${plural(Math.floor(g.days / 7), 'week')}, ${plural(g.days % 7, 'day')}` : plural(g.days / 7, 'week')} /></dl></>}
        </section>
        <section className="card" aria-label="Add or take away"><h2>Add or take away</h2>
          <div className="time-from"><Field label="Start" htmlFor="d-c"><input id="d-c" type="date" className="input" value={base} onChange={(e) => setBase(e.target.value)} /></Field><Choice label="Do" value={way} options={WAYS} onChange={setWay} /></div>
          <Options>{(['years', 'months', 'weeks', 'days', 'workdays'] as const).map((k) => <NumberField key={k} label={k === 'workdays' ? 'Working days' : k[0].toUpperCase() + k.slice(1)} min={0} max={k === 'years' ? 999 : 99999} value={by[k]} onChange={(n) => setBy({ ...by, [k]: n })} />)}</Options>
          {!moved.ok ? <p className="muted" role="status">{moved.problem.message}</p> : <><p className="big-answer" role="status">{longDate(readDate(moved.value.date))}</p><dl className="values"><ValueRow name="Date" value={moved.value.date} /><ValueRow name="Week" value={moved.value.week} /><ValueRow name="Day of the year" value={String(moved.value.dayOfYear)} hint={`${plural(moved.value.left, 'day')} left. Quarter ${moved.value.quarter}.`} /></dl></>}
        </section>
      </div>
    </ToolPage>
  )
}
