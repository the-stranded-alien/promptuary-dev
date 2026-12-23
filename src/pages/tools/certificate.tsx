import { useMemo, useRef } from 'react'
import * as I from '@/icons'
import { TextPane, ToolPage, ValueRow } from '@/components/kit'
import { Button, Notice } from '@/components/ui'
import { useApp } from '@/context/App'
import { readCertificates } from '@/lib/certificate'
import { useDraft } from '@/lib/drafts'
import { bytesToBase64 } from '@/lib/encode'
import { attempt, plural } from '@/lib/problem'
import { longIn, relative } from '@/lib/time'
import { useNow } from '@/lib/useNow'

const ID = 'certificate'
export default function Certificate() {
  const { toast } = useApp(), now = useNow(60_000), file = useRef<HTMLInputElement>(null)
  const [text, setText] = useDraft(ID, ''), result = useMemo(() => (text.trim() ? attempt(() => readCertificates(text)) : null), [text])
  const open = async (f?: File) => { if (!f) return; if (f.size > 2e6) { toast('This file is too large to be a certificate.', { tone: 'danger' }); return } const b = new Uint8Array(await f.arrayBuffer()), t = new TextDecoder().decode(b); setText(t.includes('-----BEGIN') ? t : `-----BEGIN CERTIFICATE-----\n${bytesToBase64(b).replace(/(.{64})/g, '$1\n').trim()}\n-----END CERTIFICATE-----\n`) }
  return (
    <ToolPage id={ID}><div className="panes">
      <div className="stack"><TextPane files={false} label="Certificate" value={text} onChange={setText} placeholder="-----BEGIN CERTIFICATE-----" problem={result && !result.ok ? result.problem : null} />
        <div className="inline wrap"><Button icon={I.Upload} onClick={() => file.current?.click()}>Open .pem, .crt or .cer</Button><input ref={file} type="file" hidden aria-label="Certificate file" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} /></div><p className="field-hint">To get a website’s: <code>openssl s_client -connect example.com:443 -showcerts</code></p></div>
      <div className="stack">{!result?.ok ? <section className="card" aria-label="What it says"><p className="pane-empty">What the certificate says appears here.</p></section> : <>{result.value.length > 1 && <p className="muted">{plural(result.value.length, 'certificate')} in a chain. The first is the website’s own.</p>}{result.value.map((c, i) => { const late = now > c.to, early = now < c.from; return (
        <section key={i} className="card" aria-label={c.name}><h2 className="wrap-any">{c.name}</h2>
          <Notice tone={late || early ? 'danger' : c.to - now < 14 * 864e5 ? 'warning' : 'success'}>{late ? `Expired ${relative(c.to, now)}.` : early ? `Not valid yet. Starts ${relative(c.from, now)}.` : `Valid. Expires ${relative(c.to, now)}.`} Whether it’s trusted can’t be checked here.</Notice>
          {c.weak && <Notice tone="warning">{c.weak}</Notice>}
          <dl className="values">{c.names.length > 0 && <ValueRow name="Good for" value={c.names.join(', ')} />}<ValueRow name="Given to" value={c.subject} /><ValueRow name="Given by" value={c.issuer} hint={c.self ? 'Itself: nobody else vouches for it.' : undefined} /><ValueRow name="Starts" value={longIn(c.from, 'UTC')} /><ValueRow name="Ends" value={longIn(c.to, 'UTC')} /><ValueRow name="Key" value={c.key} /><ValueRow name="Signed with" value={c.signature} />{c.uses.length > 0 && <ValueRow name="May be used for" value={c.uses.join(', ')} />}<ValueRow name="Can sign others" value={c.authority ? 'Yes' : 'No'} /><ValueRow name="Serial number" value={c.serial} /></dl></section>) })}</>}</div>
    </div></ToolPage>
  )
}
