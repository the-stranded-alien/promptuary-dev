import { useEffect, useMemo, useState } from 'react'
import { Choice, Options, ToolPage } from '@/components/kit'
import { Button, Field, IconButton } from '@/components/ui'
import * as I from '@/icons'
import { useCopy } from '@/components/kit'
import { describeCron, nextRuns, readCron } from '@/lib/cron'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'
import { localZone, longIn, relative } from '@/lib/time'

const ID = 'cron-expression'
const EXAMPLES: [string, string][] = [['*/15 * * * *', 'Every 15 minutes'], ['0 9 * * 1-5', 'Weekdays at 09:00'], ['0 0 * * *', 'Every midnight'], ['0 8 * * 1', 'Mondays at 08:00'], ['0 0 1 * *', 'First of the month'], ['30 2 * * 0', 'Sunday nights']]
const FIELDS = ['Minute', 'Hour', 'Day', 'Month', 'Weekday'], RANGES = ['0 to 59', '0 to 23', '1 to 31', '1 to 12, or JAN', '0 to 7, or MON']
const SIGNS: [string, string][] = [['*', 'Every one'], ['1,15', '1 and 15'], ['1-5', '1 to 5'], ['*/10', 'Every tenth'], ['@daily', 'Midnight. Also @hourly, @weekly, @monthly, @yearly']]

export default function CronExpression() {
  const [text, setText] = useDraft(ID, '0 9 * * 1-5')
  const [utc, setUtc] = useSaved('cron-utc', false)
  const copy = useCopy()
  // The list only changes when a minute begins
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t) }, [])
  const minute = Math.floor(now / 60000)
  const result = useMemo(() => attempt(() => { const cron = readCron(text); return { cron, words: describeCron(cron) } }), [text])
  const runs = useMemo(() => (result.ok ? nextRuns(result.value.cron, new Date(minute * 60000), 10, utc) : []), [result, minute, utc])
  const zone = utc ? 'UTC' : localZone()
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Expression">
        <Field label="Cron expression" htmlFor="cron-in" error={!result.ok ? result.problem.message : null}>
          <div className="inline"><input id="cron-in" className="input code-input cron-in" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /><IconButton label="Copy expression" icon={I.Copy} disabled={!result.ok} onClick={() => void copy(text.trim())} /></div>
        </Field>
        <p className="cron-words" role="status">{result.ok ? result.value.words : ''}</p>
        <div className="chip-row" role="group" aria-label="Examples">{EXAMPLES.map(([e, name]) => <button key={e} type="button" className="chip" aria-pressed={text.trim() === e} onClick={() => setText(e)}>{name}</button>)}</div>
      </section>
      <div className="panes panes-auto">
        <section className="card" aria-label="Next runs">
          <div className="card-head"><h2>Next runs</h2><Options><Choice label="Server’s time" value={utc ? 'utc' : 'local'} options={[['local', `Mine (${localZone().replaceAll('_', ' ')})`], ['utc', 'UTC']]} onChange={(v) => setUtc(v === 'utc')} /></Options></div>
          {runs.length ? <ol className="runs">{runs.map((d) => <li key={+d}><span>{longIn(+d, zone).replace(/:00(?= \S+$)/, '')}</span><span className="muted">{relative(+d, now)}</span></li>)}</ol> : <p className="pane-empty">{result.ok ? 'This never runs: there’s no such date.' : 'Fix the expression to see when it runs.'}</p>}
        </section>
        <section className="card" aria-label="How to write one">
          <h2>How to write one</h2>
          <div className="table-wrap" role="region" aria-label="The five fields" tabIndex={0}><table className="table"><thead><tr><th>Field</th><th>Allowed</th><th>Yours</th></tr></thead><tbody>{FIELDS.map((f, i) => <tr key={f}><td>{f}</td><td>{RANGES[i]}</td><td className="mono">{result.ok ? result.value.cron.fields[i].raw : ''}</td></tr>)}</tbody></table></div>
          <dl className="claims">{SIGNS.map(([s, what]) => <div key={s}><dt className="mono">{s}</dt><dd>{what}</dd></div>)}</dl>
          <Button size="sm" onClick={() => setText('* * * * *')}>Start from every minute</Button>
        </section>
      </div>
    </ToolPage>
  )
}
