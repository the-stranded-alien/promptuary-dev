import { useMemo, useRef, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, TextPane, ToolPage, useCopy } from '@/components/kit'
import { Button, Notice } from '@/components/ui'
import { useApp } from '@/context/App'
import { useDraft } from '@/lib/drafts'
import { base64ToBytes } from '@/lib/encode'
import { downloadBlob, formatSize } from '@/lib/files'
import { imageKind } from '@/lib/imageKind'
import { attempt, Problem } from '@/lib/problem'

const ID = 'image-base64', AS = [['data', 'Address (data:)'], ['css', 'CSS'], ['html', 'HTML'], ['raw', 'Base64 alone']] as const
export default function ImageBase64() {
  const { toast } = useApp(), copy = useCopy(), picker = useRef<HTMLInputElement>(null)
  const [text, setText] = useDraft(ID, ''), [as, setAs] = useDraft<(typeof AS)[number][0]>(`${ID}:as`, 'data'), [size, setSize] = useState<{ of: string; w: number; h: number } | null>(null), [over, setOver] = useState(false)
  const read = useMemo(() => (text.trim() ? attempt(() => { const s = text.trim(), m = /data:(image\/[\w.+-]+)?(;[\w=-]+)*?(;base64)?,([^"')\s]+)/.exec(s), bytes = m && !m[3] ? new TextEncoder().encode(decodeURIComponent(m[4])) : base64ToBytes(m ? m[4] : s), type = imageKind(bytes); if (!type) throw new Problem('This isn’t a picture that browsers can show.'); return { bytes, type, address: m ? `data:${type}${m[3] ?? ''},${m[4]}` : `data:${type};base64,${s.replace(/\s/g, '')}` } }) : null), [text])
  const done = read?.ok ? read.value : null
  const take = (f?: File) => { if (!f) return; if (f.size > 10e6) { toast(`${f.name} is ${formatSize(f.size)}. Pictures up to 10 MB work here.`, { tone: 'danger' }); return } const r = new FileReader(); r.onload = () => setText(String(r.result)); r.onerror = () => toast('This file couldn’t be read.', { tone: 'danger' }); r.readAsDataURL(f) }
  const out = !done ? '' : as === 'css' ? `background-image: url("${done.address}");` : as === 'html' ? `<img src="${done.address}" alt=""${size?.of === done.address ? ` width="${size.w}" height="${size.h}"` : ''}>` : as === 'raw' ? done.address.slice(done.address.indexOf(',') + 1) : done.address
  return (
    <ToolPage id={ID}><div className="panes">
      <div className="stack">
        <section className={`card drop${over ? ' is-over' : ''}`} aria-label="Picture" onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }}><I.Picture size={28} /><p>Drop a picture here</p><Button icon={I.Upload} onClick={() => picker.current?.click()}>Choose a picture</Button><input ref={picker} type="file" accept="image/*" hidden aria-label="Picture file" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} /></section>
        <TextPane files={false} label="Or paste Base64" value={text} onChange={setText} most={400_000} placeholder="data:image/png;base64,…" problem={read && !read.ok ? read.problem : null} />
      </div>
      <section className="card" aria-label="Result">{!done ? <p className="pane-empty">The picture and its code appear here.</p> : <>
        <div className="picture-show"><img src={done.address} alt="Your picture" onLoad={(e) => setSize({ of: done.address, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} /></div>
        <p className="muted">{done.type.replace('image/', '').replace('+xml', '').toUpperCase()}, {size?.of === done.address && size.w ? `${size.w} × ${size.h}, ` : ''}{formatSize(done.bytes.length)}. As text it’s {formatSize(out.length)}.</p>
        {done.bytes.length > 20_000 && <Notice>For pictures this large, a normal file is better: it loads beside the page and is kept for next time.</Notice>}
        <Options><Choice label="Write as" value={as} options={AS} onChange={setAs} /></Options><pre className="plain is-short" tabIndex={0} aria-label="Code">{out.length > 2000 ? `${out.slice(0, 2000)}…` : out}</pre>
        <div className="inline wrap"><Button variant="primary" icon={I.Copy} onClick={() => void copy(out)}>Copy</Button><Button icon={I.Download} onClick={() => downloadBlob(new Blob([done.bytes as Uint8Array<ArrayBuffer>], { type: done.type }), `picture.${done.type.replace('image/', '').replace('jpeg', 'jpg').replace('svg+xml', 'svg').replace('x-icon', 'ico')}`)}>Download the picture</Button></div>
      </>}</section>
    </div></ToolPage>
  )
}
