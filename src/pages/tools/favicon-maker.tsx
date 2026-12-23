import { useEffect, useRef, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, ToolPage, useCopy } from '@/components/kit'
import { Button, Field, Slider } from '@/components/ui'
import { useApp } from '@/context/App'
import { downloadBlob } from '@/lib/files'
import { useDraft } from '@/lib/drafts'
import { faviconHtml, makeIco, webManifest } from '@/lib/icons'
import { contrast, readColour } from '@/lib/colour'

const ID = 'favicon-maker', SIZES = [16, 32, 48, 180, 192, 512], SHAPES = [['round', 'Rounded'], ['square', 'Square'], ['circle', 'Circle']] as const
type Shape = (typeof SHAPES)[number][0]
interface Plan { letters: string; back: string; ink: string; shape: Shape; edge: number }
function draw(size: number, p: Plan, img: HTMLImageElement | null): HTMLCanvasElement {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d')!
  // Phones round the corners of this one themselves
  g.beginPath(); g.roundRect(0, 0, size, size, size === 180 || p.shape === 'square' ? 0 : p.shape === 'circle' ? size / 2 : size * 0.22); g.clip()
  if (!img || p.back !== 'none') { g.fillStyle = p.back === 'none' ? '#FFFFFF' : p.back; g.fillRect(0, 0, size, size) }
  g.imageSmoothingQuality = 'high'
  const room = size * (1 - (p.edge / 100) * 2)
  if (img) { const w = img.naturalWidth || 512, h = img.naturalHeight || 512, k = Math.min(room / w, room / h); g.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k) } else {
    const text = p.letters.trim() || '?'
    let px = size * 0.72
    g.textAlign = 'center'; g.fillStyle = p.ink
    do { g.font = `700 ${px}px "Inter Variable", system-ui, sans-serif`; px *= 0.94 } while (g.measureText(text).width > room * 0.86 && px > 4)
    const m = g.measureText(text)
    g.fillText(text, size / 2, size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  }
  return c
}
const png = (c: HTMLCanvasElement) => new Promise<Uint8Array>((ok, no) => c.toBlob((b) => { if (b) void b.arrayBuffer().then((a) => ok(new Uint8Array(a)), no); else no(new Error('png')) }, 'image/png'))
export default function FaviconMaker() {
  const { toast } = useApp(), copy = useCopy(), picker = useRef<HTMLInputElement>(null)
  const [plan, setPlan] = useDraft<Plan>(ID, { letters: 'D', back: '#0b7560', ink: '#ffffff', shape: 'round', edge: 8 }), [img, setImg] = useDraft<HTMLImageElement | null>(`${ID}:image`, null), [name, setName] = useDraft(`${ID}:name`, 'My site'), [shown, setShown] = useState<Record<number, string>>({})
  const set = (n: Partial<Plan>) => setPlan({ ...plan, ...n })
  useEffect(() => { let live = true; void document.fonts.load('700 40px "Inter Variable"').catch(() => {}).then(() => { if (live) setShown(Object.fromEntries(SIZES.map((s) => [s, draw(s, plan, img).toDataURL()]))) }); return () => { live = false } }, [plan, img])
  const take = (f?: File) => { if (!f) return; const url = URL.createObjectURL(f), i = new Image(); i.onload = () => { setImg(i); set({ edge: 0, back: 'none' }) }; i.onerror = () => { URL.revokeObjectURL(url); toast('This isn’t a picture that browsers can show.', { tone: 'danger' }) }; i.src = url }
  const theme = plan.back === 'none' ? '#ffffff' : plan.back
  const save = async () => { try {
    const all = Object.fromEntries(await Promise.all(SIZES.map(async (s) => [s, await png(draw(s, plan, img))] as const))) as Record<number, Uint8Array>, { zipSync, strToU8 } = await import('fflate')
    const zip = zipSync({ 'favicon.ico': makeIco([16, 32, 48].map((size) => ({ size, png: all[size] }))), 'apple-touch-icon.png': all[180], 'icon-192.png': all[192], 'icon-512.png': all[512], 'site.webmanifest': strToU8(webManifest(name.trim() || 'My site', theme)), 'add-to-head.html': strToU8(faviconHtml(theme)) }, { level: 6 })
    downloadBlob(new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), 'favicon.zip')
  } catch { toast('This browser couldn’t make the pictures. Try another picture.', { tone: 'danger' }) } }
  return (
    <ToolPage id={ID}><div className="panes">
      <section className="card" aria-label="Design" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]) }}>
        <div className="inline wrap"><Button icon={I.Upload} onClick={() => picker.current?.click()}>{img ? 'Choose another picture' : 'Use a picture'}</Button>{img && <Button variant="ghost" onClick={() => { setImg(null); set({ back: '#0b7560', edge: 8 }) }}>Use letters instead</Button>}<input ref={picker} type="file" accept="image/*" hidden aria-label="Picture for the icon" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} /></div>
        {!img && <Field label="Letters or an emoji" htmlFor="fav-text"><input id="fav-text" className="input" value={plan.letters} maxLength={12} onChange={(e) => set({ letters: [...new Intl.Segmenter().segment(e.target.value)].slice(0, 3).map((s) => s.segment).join('') })} autoComplete="off" /></Field>}
        <Options><Choice label="Shape" value={plan.shape} options={SHAPES} onChange={(shape) => set({ shape })} />{img && <Choice label="Back" value={plan.back === 'none' ? 'none' : 'colour'} options={[['none', 'See-through'], ['colour', 'A colour']] as const} onChange={(v) => set({ back: v === 'none' ? 'none' : '#ffffff' })} />}{plan.back !== 'none' && <label className="choice"><span>{img ? 'Its colour' : 'Back'}</span><input type="color" className="picker" value={plan.back} onChange={(e) => set({ back: e.target.value })} /></label>}{!img && <label className="choice"><span>Letters</span><input type="color" className="picker" value={plan.ink} onChange={(e) => set({ ink: e.target.value })} /></label>}</Options>
        <Slider label="Space around it" min={0} max={30} value={plan.edge} onChange={(edge) => set({ edge })} format={(v) => `${v}%`} />
        {!img && plan.back !== 'none' && contrast(readColour(plan.ink), readColour(plan.back)) < 3 && <p className="field-hint">These colours are alike. The letters will be hard to see in a tab.</p>}
        <Field label="Name of the website" htmlFor="fav-name" hint="Shown under the icon when someone installs the site."><input id="fav-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
      </section>
      <div className="stack"><section className="card" aria-label="Sizes"><h2>How it looks</h2><div className="tab-show"><span className="tab-mock">{shown[32] && <img src={shown[32]} width={16} height={16} alt="" />}<span>{name || 'My site'}</span></span></div><ul className="icon-sizes">{[16, 32, 48, 180].map((s) => <li key={s}>{shown[s] && <img src={shown[s]} width={Math.min(96, s)} height={Math.min(96, s)} alt={`Icon at ${s} pixels`} />}<span className="muted">{s}</span></li>)}</ul><div className="inline wrap"><Button variant="primary" icon={I.Download} onClick={() => void save()}>Download all (.zip)</Button><Button icon={I.Copy} onClick={() => void copy(faviconHtml(theme), 'HTML copied.')}>Copy HTML</Button></div><p className="field-hint">The zip has favicon.ico, the icons for phones, a manifest, and the lines for your page’s head. Put the files in the top folder of your website.</p></section></div>
    </div></ToolPage>
  )
}
