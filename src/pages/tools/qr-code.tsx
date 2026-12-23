import { useMemo } from 'react'
import * as I from '@/icons'
import { Choice, Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button, Field, Notice } from '@/components/ui'
import { contrast, readColour } from '@/lib/colour'
import { useDraft } from '@/lib/drafts'
import { downloadBlob } from '@/lib/files'
import { attempt } from '@/lib/problem'
import { LEVELS, qr, qrSvg, wifi, type Level } from '@/lib/qr'

const ID = 'qr-code', KINDS = [['text', 'Link or text'], ['wifi', 'Wi-Fi']] as const, SAFE = [['WPA', 'WPA (most)'], ['WEP', 'WEP (old)'], ['nopass', 'No password']] as const
export default function QrCode() {
  const copy = useCopy()
  const [text, setText] = useDraft(ID, 'https://dev.promptuary.in'), [kind, setKind] = useDraft<'text' | 'wifi'>(`${ID}:kind`, 'text'), [level, setLevel] = useDraft<Level>(`${ID}:level`, 'M'), [dark, setDark] = useDraft(`${ID}:dark`, '#13111f'), [light, setLight] = useDraft(`${ID}:light`, '#ffffff'), [net, setNet] = useDraft<Parameters<typeof wifi>[0]>(`${ID}:wifi`, { name: '', password: '', kind: 'WPA', hidden: false })
  const say = kind === 'wifi' ? (net.name ? wifi(net) : '') : text, result = useMemo(() => (say ? attempt(() => qr(say, level)) : null), [say, level]), m = result?.ok ? result.value : null
  const faint = useMemo(() => { const a = readColour(dark), b = readColour(light); return contrast(a, b) < 3 }, [dark, light])
  const png = () => { const px = Math.max(8, Math.ceil(1024 / (m!.length + 8))), n = (m!.length + 8) * px, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d')!; g.fillStyle = light; g.fillRect(0, 0, n, n); g.fillStyle = dark; m!.forEach((r, y) => r.forEach((on, x) => { if (on) g.fillRect((x + 4) * px, (y + 4) * px, px, px) })); c.toBlob((b) => { if (b) downloadBlob(b, 'qr-code.png') }) }
  return (
    <ToolPage id={ID}><div className="panes">
      <section className="card" aria-label="Contents"><Options><Choice label="For" value={kind} options={KINDS} onChange={setKind} /><Choice label="Repair" value={level} options={LEVELS} onChange={setLevel} /></Options>
        {kind === 'text' ? <Field label="Link or text" htmlFor="qr-text" error={result && !result.ok ? result.problem.message : null}><textarea id="qr-text" className="input area" rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
          : <><Field label="Network name" htmlFor="qr-name"><input id="qr-name" className="input" value={net.name} onChange={(e) => setNet({ ...net, name: e.target.value })} autoComplete="off" /></Field><Choice label="Security" value={net.kind} options={SAFE} onChange={(v) => setNet({ ...net, kind: v })} />{net.kind !== 'nopass' && <Field label="Password" htmlFor="qr-pw" hint="Anyone who scans the code can read it."><input id="qr-pw" className="input code-input" value={net.password} onChange={(e) => setNet({ ...net, password: e.target.value })} autoComplete="off" /></Field>}<Tick label="The network is hidden" checked={net.hidden} onChange={(hidden) => setNet({ ...net, hidden })} /></>}
        <Options><label className="choice"><span>Squares</span><input type="color" className="picker" value={dark} onChange={(e) => setDark(e.target.value)} /></label><label className="choice"><span>Back</span><input type="color" className="picker" value={light} onChange={(e) => setLight(e.target.value)} /></label></Options>
        {faint && <Notice tone="warning">These colours are too alike. Many phones won’t read this code.</Notice>}
        <p className="field-hint">A higher repair level still scans when part of the code is covered or dirty, and needs more squares.</p>
      </section>
      <section className="card qr" aria-label="QR code">{m ? <><img src={`data:image/svg+xml,${encodeURIComponent(qrSvg(m, { dark, light }))}`} alt={`QR code for ${kind === 'wifi' ? `the network ${net.name}` : text.slice(0, 80)}`} /><div className="inline wrap"><Button variant="primary" icon={I.Download} onClick={png}>PNG</Button><Button icon={I.Download} onClick={() => downloadBlob(new Blob([qrSvg(m, { dark, light })], { type: 'image/svg+xml' }), 'qr-code.svg')}>SVG</Button><Button icon={I.Copy} onClick={() => void copy(qrSvg(m, { dark, light }), 'SVG copied.')}>Copy SVG</Button></div></> : <p className="pane-empty">The code appears here as you type.</p>}</section>
    </div></ToolPage>
  )
}
