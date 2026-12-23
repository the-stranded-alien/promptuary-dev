import * as I from '@/icons'
import { Choice, Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button, IconButton, Segmented, Slider } from '@/components/ui'
import { gradientCss, shadowCss, type Gradient, type Shadow } from '@/lib/css'
import { useDraft } from '@/lib/drafts'

const ID = 'css-gradient-shadow', KINDS = [['linear', 'Straight'], ['radial', 'From the middle'], ['conic', 'Around']] as const
const SETS: [string, [string, number][]][] = [['Dawn', [['#581cf9', 0], ['#eb2c87', 55], ['#feaa02', 100]]], ['Lagoon', [['#0b7560', 0], ['#3dd6b3', 100]]], ['Dusk', [['#13111f', 0], ['#4a2bb8', 60], ['#ff7d7f', 100]]], ['Peach', [['#ffecd2', 0], ['#fcb69f', 100]]]]
const DEPTHS: [string, Shadow[]][] = [['Soft', [{ x: 0, y: 1, blur: 2, spread: 0, colour: '#13111f', strength: 8, inset: false }, { x: 0, y: 8, blur: 24, spread: -4, colour: '#13111f', strength: 14, inset: false }]], ['High', [{ x: 0, y: 24, blur: 48, spread: -12, colour: '#13111f', strength: 30, inset: false }]], ['Hard', [{ x: 6, y: 6, blur: 0, spread: 0, colour: '#13111f', strength: 100, inset: false }]], ['Pressed', [{ x: 0, y: 2, blur: 6, spread: 0, colour: '#13111f', strength: 28, inset: true }]]]
export default function CssMaker() {
  const copy = useCopy()
  const [tab, setTab] = useDraft<'gradient' | 'shadow'>(`${ID}:tab`, 'gradient')
  const [g, setG] = useDraft<Gradient>(`${ID}:gradient`, { kind: 'linear', angle: 120, smooth: true, stops: SETS[0][1].map(([colour, at]) => ({ colour, at })) }), [list, setList] = useDraft<Shadow[]>(`${ID}:shadow`, DEPTHS[0][1])
  const stop = (i: number, n: Partial<Gradient['stops'][number]>) => setG({ ...g, stops: g.stops.map((s, j) => (j === i ? { ...s, ...n } : s)) }), shade = (i: number, n: Partial<Shadow>) => setList(list.map((s, j) => (j === i ? { ...s, ...n } : s)))
  const css = tab === 'gradient' ? `${g.smooth ? `background: ${gradientCss(g, true)}; /* older browsers */\n` : ''}background: ${gradientCss(g)};` : `box-shadow: ${list.map(shadowCss).join(',\n  ') || 'none'};`
  return (
    <ToolPage id={ID}>
      <Options><Segmented hideLabel label="Make" value={tab} onChange={setTab} options={[{ value: 'gradient', label: 'Gradient' }, { value: 'shadow', label: 'Shadow' }]} /></Options>
      <div className="panes">
        <section className="card" aria-label="Settings">
          {tab === 'gradient' ? <><div className="inline wrap">{SETS.map(([n, s]) => <Button key={n} size="sm" onClick={() => setG({ ...g, stops: s.map(([colour, at]) => ({ colour, at })) })}>{n}</Button>)}</div><Options><Choice label="Direction" value={g.kind} options={KINDS} onChange={(kind) => setG({ ...g, kind })} /><Tick label="Even colours in between" checked={g.smooth} onChange={(smooth) => setG({ ...g, smooth })} /></Options>
            {g.kind !== 'radial' && <Slider label="Angle" min={0} max={360} value={g.angle} onChange={(angle) => setG({ ...g, angle })} format={(v) => `${v}°`} />}
            <ul className="stops">{g.stops.map((s, i) => <li key={i} className="inline"><input type="color" className="picker" aria-label={`Colour ${i + 1}`} value={s.colour} onChange={(e) => stop(i, { colour: e.target.value })} /><div className="grow"><Slider label={`Place of colour ${i + 1}`} min={0} max={100} value={s.at} onChange={(at) => stop(i, { at })} format={(v) => `${v}%`} /></div><IconButton label={`Remove colour ${i + 1}`} icon={I.X} disabled={g.stops.length < 3} onClick={() => setG({ ...g, stops: g.stops.filter((_s, j) => j !== i) })} /></li>)}</ul>
            <Button size="sm" icon={I.Plus} disabled={g.stops.length > 7} onClick={() => setG({ ...g, stops: [...g.stops, { colour: '#21a98d', at: 100 }] })}>Add a colour</Button></>
            : <><div className="inline wrap">{DEPTHS.map(([n, s]) => <Button key={n} size="sm" onClick={() => setList(s)}>{n}</Button>)}</div>{list.map((s, i) => <fieldset key={i} className="shadow-set"><legend>Shadow {i + 1}</legend><div className="sliders"><Slider label="Across" min={-60} max={60} value={s.x} onChange={(x) => shade(i, { x })} format={(v) => `${v}px`} /><Slider label="Down" min={-60} max={60} value={s.y} onChange={(y) => shade(i, { y })} format={(v) => `${v}px`} /><Slider label="Blur" min={0} max={120} value={s.blur} onChange={(blur) => shade(i, { blur })} format={(v) => `${v}px`} /><Slider label="Spread" min={-40} max={40} value={s.spread} onChange={(spread) => shade(i, { spread })} format={(v) => `${v}px`} /><Slider label="Strength" min={0} max={100} value={s.strength} onChange={(strength) => shade(i, { strength })} format={(v) => `${v}%`} /></div><Options><label className="choice"><span>Colour</span><input type="color" className="picker" value={s.colour} onChange={(e) => shade(i, { colour: e.target.value })} /></label><Tick label="Inside" checked={s.inset} onChange={(inset) => shade(i, { inset })} />{list.length > 1 && <Button size="sm" variant="ghost" icon={I.X} onClick={() => setList(list.filter((_s, j) => j !== i))}>Remove</Button>}</Options></fieldset>)}<Button size="sm" icon={I.Plus} disabled={list.length > 5} onClick={() => setList([...list, { x: 0, y: 4, blur: 12, spread: 0, colour: '#13111f', strength: 15, inset: false }])}>Add a shadow</Button></>}
        </section>
        <div className="stack"><div className="css-show" role="img" aria-label={tab === 'gradient' ? 'The gradient' : 'A box with this shadow'}>{tab === 'gradient' ? <span style={{ background: gradientCss(g) }} className="is-full" /> : <span className="css-box" style={{ boxShadow: list.map(shadowCss).join(', ') }} />}</div>
          <section className="card" aria-label="CSS"><div className="card-head"><h2>CSS</h2><Button size="sm" variant="primary" icon={I.Copy} onClick={() => void copy(css)}>Copy</Button></div><pre className="plain" tabIndex={0} aria-label="CSS, text">{css}</pre></section></div>
      </div>
    </ToolPage>
  )
}
