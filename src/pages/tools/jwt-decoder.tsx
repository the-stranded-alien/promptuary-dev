import { useEffect, useMemo, useState } from 'react'
import * as I from '@/icons'
import { colourJson, Panes, TextPane, Tick, ToolPage, useCopy } from '@/components/kit'
import { Field, IconButton, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { fromData, writeJson } from '@/lib/json'
import { CLAIMS, readToken, validity, verify, type Token } from '@/lib/jwt'
import { attempt } from '@/lib/problem'
import { localZone, longIn, relative } from '@/lib/time'

const ID = 'jwt-decoder'
const SECRET = 'your-256-bit-secret'
const EXAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

type Check = { state: 'none' | 'real' | 'false' } | { state: 'problem'; message: string }

function useCheck(token: Token | null, key: string, base64: boolean): Check {
  const [answer, setAnswer] = useState<{ of: string; check: Check }>({ of: '', check: { state: 'none' } })
  const of = token && key.trim() ? JSON.stringify([token.signed, [...token.signature], key, base64]) : ''
  useEffect(() => {
    if (!of || !token) return
    let live = true
    verify(token, key, { secretIsBase64: base64 })
      .then((ok): Check => ({ state: ok ? 'real' : 'false' }), (e: Error): Check => ({ state: 'problem', message: e.message }))
      .then((check) => { if (live) setAnswer({ of, check }) })
    return () => { live = false }
  }, [of, token, key, base64])
  return of && answer.of === of ? answer.check : { state: 'none' }
}

function Json({ title, text }: { title: string; text: string }) {
  const copy = useCopy()
  return (
    <section className="pane pane-auto" aria-label={title}>
      <div className="pane-head"><h2>{title}</h2><div className="pane-actions"><IconButton label={`Copy ${title.toLowerCase()}`} icon={I.Copy} onClick={() => void copy(text)} /></div></div>
      <pre tabIndex={0} aria-label={`${title}, text`}>{colourJson(text)}</pre>
    </section>
  )
}

const TIMES = ['exp', 'nbf', 'iat', 'auth_time']

export default function JwtDecoder() {
  const [text, setText] = useDraft(ID, '')
  const [key, setKey] = useDraft(`${ID}:key`, '')
  const [base64, setBase64] = useDraft<boolean>(`${ID}:base64`, false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const result = useMemo(() => (text.trim() ? attempt(() => readToken(text)) : null), [text])
  const token = result?.ok ? result.value : null
  const check = useCheck(token, key, base64)
  const valid = token && validity(token.claims, now), zone = localZone()
  const secret = token?.algorithm.startsWith('HS') ?? true
  const unsigned = token?.algorithm.toLowerCase() === 'none'
  return (
    <ToolPage id={ID}>
      <Panes>
        <div className="stack">
          <TextPane label="Your token" value={text} onChange={(v) => { setText(v); if (v === EXAMPLE && !key) setKey(SECRET) }} example={EXAMPLE} files={false} placeholder="Paste a token. “Bearer” in front is fine" problem={result && !result.ok ? result.problem : null} />
          <section className="card" aria-label="Signature">
            <Field label={secret ? 'Secret' : 'Public key'} htmlFor="jwt-key" hint={secret ? 'To check who signed the token. Kept in this tab only.' : 'PEM, a JWK, or a whole key set (JWKS).'}>
              <textarea id="jwt-key" className="input code-input" rows={secret ? 1 : 4} value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" />
            </Field>
            {secret && <Tick label="The secret is Base64" checked={base64} onChange={setBase64} />}
            <div role="status">
              {check.state === 'real' && <Notice tone="success">The signature is real: this key signed the token, and nothing was changed since.</Notice>}
              {check.state === 'false' && <Notice tone="danger">The signature doesn’t fit this key. The key is wrong, or the token was changed.</Notice>}
              {check.state === 'problem' && <Notice tone="warning">{check.message}</Notice>}
            </div>
          </section>
        </div>
        {!token ? <section className="pane pane-result" aria-label="Contents"><div className="pane-head"><h2>Contents</h2></div><p className="pane-empty">What the token says appears here.</p></section> : (
          <div className="stack">
            {unsigned ? <Notice tone="danger">This token isn’t signed, so anyone could have written it. Never accept it as proof.</Notice>
              : check.state !== 'real' && <Notice>Anyone can read or write a token. Only the signature shows who made it.</Notice>}
            <section className="card" aria-label="In plain words">
              <p className={`token-state is-${valid!.state}`}>
                {valid!.state === 'expired' ? <I.Warning size={18} /> : <I.Clock size={18} />}
                {valid!.at === undefined ? 'Has no end date' : `${{ expired: 'Expired', early: 'Not valid yet. Starts', valid: 'Not expired. Ends', forever: '' }[valid!.state]} ${relative(valid!.at, now)}`}
              </p>
              <dl className="claims">
                <div><dt>Signed with</dt><dd className="mono">{token.algorithm}</dd></div>
                {[...token.claims].filter(([k]) => Object.hasOwn(CLAIMS, k) || TIMES.includes(k)).map(([k, v]) => (
                  <div key={k}><dt>{CLAIMS[k] ?? 'Signed in'} <span className="mono muted">{k}</span></dt>
                    <dd>{TIMES.includes(k) && typeof v === 'number' && Math.abs(v) < 8.64e12 ? <>{longIn(v * 1000, zone)} <span className="muted">({relative(v * 1000, now)})</span></> : <span className="mono">{typeof v === 'string' ? v : writeJson(fromData(v), { indent: 0 })}</span>}</dd></div>
                ))}
              </dl>
            </section>
            <Json title="Payload" text={token.payload} />
            <Json title="Header" text={token.header} />
          </div>
        )}
      </Panes>
    </ToolPage>
  )
}
