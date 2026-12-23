import { useMemo } from 'react'
import { ToolPage, ValueRow } from '@/components/kit'
import { Field, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { about, contains, facts, readNet, split } from '@/lib/subnet'

const ID = 'ip-subnet', n = (x: bigint) => x.toLocaleString('en-GB')
export default function IpSubnet() {
  const [text, setText] = useDraft(ID, '10.0.12.77/22'), [other, setOther] = useDraft(`${ID}:other`, ''), [into, setInto] = useDraft(`${ID}:into`, '')
  const result = useMemo(() => (text.trim() ? attempt(() => readNet(text)) : null), [text]), net = result?.ok ? result.value : null, f = net && facts(net)
  const inside = useMemo(() => (net && other.trim() ? attempt(() => { const x = readNet(other); if (x.v !== net.v) return 'The two aren’t of the same kind (IPv4 and IPv6).'; return contains(net, x) }) : null), [net, other])
  const max = net?.v === 6 ? 128 : 32, to = net ? (into && Number(into) >= net.prefix && Number(into) <= max ? Number(into) : Math.min(max, net.prefix + 2)) : 0
  const parts = useMemo(() => (net ? split(net, to) : null), [net, to])
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Network"><Field label="Address and prefix" htmlFor="net-in" error={result && !result.ok ? result.problem.message : null} hint="IPv4 or IPv6, such as 192.168.1.0/24, 10.0.0.1 255.255.0.0 or 2001:db8::/48."><input id="net-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field></section>
      {net && f && parts && <div className="panes">
        <section className="card" aria-label="Facts"><h2>{about(net)}</h2><dl className="values"><ValueRow name="Network" value={f.network} /><ValueRow name="First address" value={f.from} /><ValueRow name="Last address" value={f.to} />{f.broadcast && <ValueRow name="Broadcast" value={f.broadcast} />}{f.mask && <ValueRow name="Mask" value={f.mask} />}{f.wildcard && <ValueRow name="Wildcard" value={f.wildcard} />}<ValueRow name="For devices" value={n(f.usable)} hint={f.usable === f.total ? undefined : `${n(f.total)} addresses in all`} /></dl></section>
        <div className="stack">
          <section className="card" aria-label="Is it inside?"><Field label="Is this address inside?" htmlFor="net-other" error={inside && !inside.ok ? inside.problem.message : null}><input id="net-other" className="input code-input" value={other} onChange={(e) => setOther(e.target.value)} placeholder={net.v === 4 ? '10.0.13.1' : '2001:db8::1'} spellCheck={false} autoComplete="off" /></Field><div role="status">{inside?.ok && (typeof inside.value === 'string' ? <Notice tone="warning">{inside.value}</Notice> : inside.value ? <Notice tone="success">Yes, it’s inside {f.network}.</Notice> : <Notice tone="danger">No, it’s outside {f.network}.</Notice>)}</div></section>
          <section className="card" aria-label="Split"><div className="card-head"><h2>Split into /{to}</h2><label className="choice"><span>Prefix</span><input className="input number" type="number" min={net.prefix} max={max} value={to} onChange={(e) => setInto(e.target.value)} /></label></div><p className="muted">{n(parts.total)} {parts.total === 1n ? 'network' : 'networks'}{parts.total > BigInt(parts.list.length) ? `. The first ${parts.list.length} are here.` : ''}</p><ul className="chips-list mono" tabIndex={0} aria-label="Networks">{parts.list.map((p) => <li key={p}>{p}</li>)}</ul></section>
        </div>
      </div>}
    </ToolPage>
  )
}
