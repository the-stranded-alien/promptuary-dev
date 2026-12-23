import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { Field, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { plural } from '@/lib/problem'
import { MOST, type RegexAnswer, type RegexJob } from '@/lib/regex'

const ID = 'regex-tester'
const FLAGS = [['g', 'All matches'], ['i', 'Ignore capitals'], ['m', '^ and $ at each line'], ['s', '. matches line breaks'], ['u', 'Full Unicode']] as const
const PATTERN = String.raw`(?<name>[\w.]+)@(?<site>[\w-]+\.\w+)`
const TEXT = 'Write to asha@example.com or tom.lee@test.org.\nNot an address: hello@there\n'
const LIMIT = 2000

type State = { of: string; answer: RegexAnswer | null; slow?: boolean }

/** Runs in a worker. A pattern that takes too long is stopped, and the page never freezes. */
function useRegex(job: RegexJob | null): { answer: RegexAnswer | null; slow: boolean; busy: boolean } {
  const worker = useRef<Worker | null>(null)
  const [state, setState] = useState<State>({ of: '', answer: null })
  const of = job ? JSON.stringify(job) : ''
  useEffect(() => () => { worker.current?.terminate(); worker.current = null }, [])
  useEffect(() => {
    if (!of) return
    let stop: ReturnType<typeof setTimeout>
    const start = setTimeout(() => {
      const w = (worker.current ??= new Worker(new URL('../../lib/regex.worker.ts', import.meta.url), { type: 'module' }))
      const quit = () => { w.terminate(); if (worker.current === w) worker.current = null }
      stop = setTimeout(() => { quit(); setState({ of, answer: null, slow: true }) }, LIMIT)
      w.onmessage = (e: MessageEvent<RegexAnswer>) => { clearTimeout(stop); setState({ of, answer: e.data }) }
      w.onerror = () => { clearTimeout(stop); quit(); setState({ of, answer: { error: 'The browser couldn’t run this pattern.', matches: [], more: false } }) }
      w.postMessage(JSON.parse(of))
    }, 80)
    return () => {
      clearTimeout(start)
      // Still running: a new pattern shouldn't wait for the old one
      if (stop) { clearTimeout(stop); if (worker.current) { worker.current.onmessage = null } }
    }
  }, [of])
  return of ? { answer: state.answer, slow: state.of === of && !!state.slow, busy: state.of !== of } : { answer: null, slow: false, busy: false }
}

function Marked({ text, answer }: { text: string; answer: RegexAnswer }) {
  const out: ReactNode[] = []
  let last = 0
  answer.matches.forEach((m, i) => {
    out.push(text.slice(last, m.start), <mark key={i} className={i % 2 ? 'is-odd' : undefined}>{m.text}</mark>)
    last = m.end
  })
  out.push(text.slice(last, last + 100_000))
  return <pre tabIndex={0} aria-label="Your text with the matches marked">{out}</pre>
}

export default function RegexTester() {
  const [pattern, setPattern] = useDraft(`${ID}:pattern`, PATTERN)
  const [flags, setFlags] = useDraft(`${ID}:flags`, 'g')
  const [text, setText] = useDraft(ID, TEXT)
  const [replacing, setReplacing] = useDraft<boolean>(`${ID}:replacing`, false)
  const [replace, setReplace] = useDraft(`${ID}:replace`, '$<site>')
  const job = useMemo(() => (pattern ? { pattern, flags, text, replace: replacing ? replace : null } : null), [pattern, flags, text, replacing, replace])
  const { answer, slow, busy } = useRegex(job)
  // While a new answer is on its way the old one doesn't fit the text
  const ready = !busy && answer && !answer.error ? answer : null
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Pattern">
        <Field label="Pattern" htmlFor="re-pattern" error={!busy && answer?.error ? answer.error : null} hint="JavaScript’s regular expressions. No slashes around it.">
          <div className="pattern"><span aria-hidden="true">/</span><input id="re-pattern" className="input code-input" value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" aria-invalid={!busy && !!answer?.error || undefined} /><span aria-hidden="true">/{flags}</span></div>
        </Field>
        <Options>
          {FLAGS.map(([f, label]) => <Tick key={f} label={label} checked={flags.includes(f)} onChange={(on) => setFlags(FLAGS.map(([x]) => x).filter((x) => (x === f ? on : flags.includes(x))).join(''))} />)}
          <Tick label="Replace" checked={replacing} onChange={setReplacing} />
        </Options>
        {replacing && <Field label="Replace with" htmlFor="re-replace" hint="$1 is the first group, $<name> a named one, $& the whole match."><input id="re-replace" className="input code-input" value={replace} onChange={(e) => setReplace(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" /></Field>}
      </section>
      {slow && <Notice tone="warning">Stopped after two seconds. This pattern may take almost forever on this text. Look for a repeat inside a repeat, like (a+)+.</Notice>}
      <Panes>
        <TextPane label="Your text" value={text} onChange={setText} placeholder="Paste the text to search in" />
        <div className="stack">
          <section className="pane pane-result pane-auto" aria-label="Matches">
            <div className="pane-head"><h2>Matches</h2><p className="pane-count" role="status">{ready ? (ready.more ? `The first ${MOST.toLocaleString('en-GB')}` : ready.matches.length ? plural(ready.matches.length, 'match', 'matches') : 'None') : ''}</p></div>
            {ready && text ? <Marked text={text} answer={ready} /> : <p className="pane-empty">{!pattern ? 'Type a pattern to see what it finds.' : !text ? 'Paste a text to search in.' : answer?.error && !busy ? 'Fix the pattern to see its matches.' : slow ? 'No result.' : 'Searching…'}</p>}
          </section>
          {ready && ready.matches.some((m) => m.groups.length) && (
            <div className="table-wrap" role="region" aria-label="Groups" tabIndex={0}>
              <table className="table"><thead><tr><th>Match</th>{ready.matches[0].groups.map((g) => <th key={g.name}>{/^\d+$/.test(g.name) ? `Group ${g.name}` : g.name}</th>)}</tr></thead>
                <tbody>{ready.matches.slice(0, 100).map((m, i) => <tr key={i}><td className="mono">{m.text}</td>{m.groups.map((g) => <td key={g.name} className="mono">{g.text ?? <span className="muted">none</span>}</td>)}</tr>)}</tbody></table>
              {ready.matches.length > 100 && <p className="muted table-note">The first 100 matches.</p>}
            </div>
          )}
          {replacing && <ResultPane label="After replacing" text={ready?.replaced ?? ''} from={ID} file="replaced.txt" empty="The new text appears here." />}
        </div>
      </Panes>
    </ToolPage>
  )
}
