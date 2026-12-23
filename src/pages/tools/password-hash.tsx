import { useEffect, useRef, useState } from 'react'
import * as I from '@/icons'
import { Choice, oneOf, Options, ToolPage, useCopy } from '@/components/kit'
import { Button, Field, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import type { HashAnswer, HashJob } from '@/lib/passwordHash'
import { useSaved } from '@/lib/store'

const ID = 'password-hash', KINDS = [['argon2id', 'Argon2id (best for new apps)'], ['bcrypt', 'bcrypt']] as const, MEMORY = [['19456', '19 MB, 2 rounds'], ['47104', '46 MB, 1 round'], ['65536', '64 MB, 3 rounds']] as const, ROUNDS: Record<string, number> = { '19456': 2, '47104': 1, '65536': 3 }, COST = ['8', '10', '11', '12', '13', '14'].map((c) => [c, c] as const)
export default function PasswordHash() {
  const copy = useCopy()
  const [password, setPassword] = useDraft(`${ID}:password`, ''), [hash, setHash] = useDraft(ID, ''), [test, setTest] = useDraft(`${ID}:test`, '')
  const [k, setKind] = useSaved<string>('pwhash-kind', 'argon2id'), [m, setMemory] = useSaved<string>('pwhash-memory', '19456'), [c, setCost] = useSaved<string>('pwhash-cost', '12')
  const kind = oneOf(KINDS, k), memory = oneOf(MEMORY, m), cost = oneOf(COST, c, '12')
  const [made, setMade] = useState<HashAnswer | null>(null), [checked, setChecked] = useState<HashAnswer | null>(null), [busy, setBusy] = useState<'make' | 'check' | null>(null)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const run = (job: HashJob, which: 'make' | 'check') => {
    worker.current?.terminate()
    const w = worker.current = new Worker(new URL('../../lib/passwordHash.worker.ts', import.meta.url), { type: 'module' }), done = (a: HashAnswer) => { w.terminate(); setBusy(null); if (which === 'make') { setMade(a); if (a.text) setHash(a.text) } else setChecked(a) }
    setBusy(which); w.onmessage = (e: MessageEvent<HashAnswer>) => done(e.data); w.onerror = () => done({ error: 'The browser couldn’t do this. Try less memory.', took: 0 }); w.postMessage(job)
  }
  return (
    <ToolPage id={ID}><div className="panes">
      <form className="card" aria-label="Make a hash" onSubmit={(e) => { e.preventDefault(); if (password) run(kind === 'bcrypt' ? { do: 'bcrypt', password, cost: Number(cost) } : { do: 'argon2id', password, memory: Number(memory), rounds: ROUNDS[memory], lanes: 1 }, 'make') }}><h2>Make a hash</h2>
        <Field label="Password" htmlFor="ph-pw"><input id="ph-pw" className="input code-input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" spellCheck={false} /></Field>
        <Options><Choice label="Kind" value={kind} options={KINDS} onChange={setKind} />{kind === 'bcrypt' ? <Choice label="Cost" value={cost} options={COST} onChange={setCost} /> : <Choice label="Effort" value={memory} options={MEMORY} onChange={setMemory} />}</Options>
        <Button variant="primary" type="submit" busy={busy === 'make'} disabled={!password}>Make the hash</Button>
        <div role="status">{made?.error ? <Notice tone="danger">{made.error}</Notice> : made?.text && <div className="stack-sm"><p className="mono wrap-any">{made.text}</p><div className="inline"><Button size="sm" icon={I.Copy} onClick={() => void copy(made.text!)}>Copy</Button><span className="muted">Took {Math.round(made.took)} ms here. The slower, the harder to guess.</span></div></div>}</div>
      </form>
      <form className="card" aria-label="Check a password" onSubmit={(e) => { e.preventDefault(); run({ do: 'check', password: test, hash: hash.trim() }, 'check') }}><h2>Check a password</h2>
        <Field label="Hash" htmlFor="ph-hash" hint="Starts with $argon2id$, $2b$ or similar."><textarea id="ph-hash" className="input code-input area" rows={3} value={hash} onChange={(e) => { setHash(e.target.value); setChecked(null) }} spellCheck={false} /></Field>
        <Field label="Password to check" htmlFor="ph-test"><input id="ph-test" className="input code-input" value={test} onChange={(e) => { setTest(e.target.value); setChecked(null) }} autoComplete="off" spellCheck={false} /></Field>
        <Button variant="primary" type="submit" busy={busy === 'check'} disabled={!hash.trim()}>Check</Button>
        <div role="status">{checked && (checked.error ? <Notice tone="danger">{checked.error}</Notice> : checked.fits ? <Notice tone="success">Yes, this password made the hash.</Notice> : <Notice tone="danger">No, this isn’t the password.</Notice>)}</div>
      </form>
    </div></ToolPage>
  )
}
