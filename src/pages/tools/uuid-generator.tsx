import { useMemo, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, Panes, ResultPane, Tick, ToolPage, ValueRow } from '@/components/kit'
import { Button, Field } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'
import { isoIn, relative } from '@/lib/time'
import { inspect, v4, v7 } from '@/lib/uuid'

const ID = 'uuid-generator'
const VERSIONS = [['4', 'Version 4 (random)'], ['7', 'Version 7 (sorts by time)']] as const
const many = (version: string, n: number) => Array.from({ length: n }, () => (version === '7' ? v7() : v4()))

export default function UuidGenerator() {
  const [savedVersion, setVersion] = useSaved<string>('uuid-version', '4')
  const [savedCount, setCount] = useSaved('uuid-count', 5)
  const [upper, setUpper] = useSaved('uuid-upper', false)
  const [plain, setPlain] = useSaved('uuid-plain', false)
  const [look, setLook] = useDraft(ID, '')
  const version = savedVersion === '7' ? '7' : '4', count = Math.min(1000, Math.max(1, Math.round(savedCount)))
  const [made, setMade] = useState(() => ({ version, list: many(version, count) }))
  const again = (v = version, n = count) => setMade({ version: v, list: many(v, n) })
  const text = made.list.map((u) => { const x = plain ? u.replaceAll('-', '') : u; return upper ? x.toUpperCase() : x }).join('\n')
  const [typed, setTyped] = useState(String(count))
  const info = useMemo(() => (look.trim() ? attempt(() => inspect(look)) : null), [look])
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="Kind" value={version} options={VERSIONS} onChange={(v) => { setVersion(v); again(v) }} />
        <label className="choice"><span>How many</span><input className="input number" type="number" min={1} max={1000} value={typed} onBlur={() => setTyped(String(count))}
          onChange={(e) => { setTyped(e.target.value); const n = Math.round(Number(e.target.value)); if (n >= 1) { const c = Math.min(1000, n); setCount(c); again(version, c) } }} /></label>
        <Tick label="Capitals" checked={upper} onChange={setUpper} />
        <Tick label="No hyphens" checked={plain} onChange={setPlain} />
        <Button variant="primary" icon={I.Refresh} onClick={() => again()}>Make new ones</Button>
      </Options>
      <Panes>
        <ResultPane label="UUIDs" text={text} from={ID} file="uuids.txt" empty="" />
        <section className="card" aria-label="Look inside a UUID">
          <h2>Look inside a UUID</h2>
          <Field label="UUID" htmlFor="uuid-look" error={info && !info.ok ? info.problem.message : null} hint="See its version, and when it was made if it says so."><input id="uuid-look" className="input code-input" value={look} onChange={(e) => setLook(e.target.value)} placeholder={made.list[0]} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field>
          {info?.ok ? (
            <dl className="values">
              <ValueRow name="Version" value={info.value.version} hint={info.value.about} />
              {info.value.time !== undefined && <ValueRow name="Made" value={isoIn(info.value.time, 'UTC')} hint={relative(info.value.time)} />}
              <ValueRow name="Standard form" value={info.value.uuid} />
            </dl>
          ) : (
            <div className="field-hint stack-sm">
              <p><b>Version 4</b> is random and says nothing about itself. Use it unless you have a reason not to.</p>
              <p><b>Version 7</b> starts with the time, so new rows go at the end of a database index, which is faster. Anyone who sees one knows when it was made.</p>
            </div>
          )}
        </section>
      </Panes>
    </ToolPage>
  )
}
