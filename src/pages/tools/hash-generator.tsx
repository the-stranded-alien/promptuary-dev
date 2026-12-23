import { useEffect, useRef, useState } from 'react'
import * as I from '@/icons'
import { Panes, TextPane, Tick, ToolPage, ValueRow } from '@/components/kit'
import { Button, Field, IconButton, Notice } from '@/components/ui'
import { useApp } from '@/context/App'
import { useDraft } from '@/lib/drafts'
import { formatSize } from '@/lib/files'
import { ALGORITHMS, cleanHash, hash, hmac, WEAK, type Algorithm } from '@/lib/hash'

const ID = 'hash-generator'
const MOST = 1024 ** 3
type Hashes = { algorithm: Algorithm; value: string }[]

export default function HashGenerator() {
  const { toast } = useApp()
  const [text, setText] = useDraft(ID, '')
  const [key, setKey] = useDraft(`${ID}:key`, '')
  const [expected, setExpected] = useDraft(`${ID}:expected`, '')
  const [upper, setUpper] = useDraft<boolean>(`${ID}:upper`, false)
  const [file, setFile] = useState<File | null>(null)
  const [hashes, setHashes] = useState<Hashes>([])
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const list = ALGORITHMS.filter((a) => !key || a !== 'MD5')
  useEffect(() => {
    let live = true
    const slow = setTimeout(() => { if (live) setBusy(true) }, 150)
    void (async () => {
      try {
        const data = file ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(text)
        const out: Hashes = []
        for (const algorithm of ALGORITHMS) {
          if (!live) return
          if (key && algorithm === 'MD5') continue
          out.push({ algorithm, value: key ? await hmac(data, key, algorithm as Exclude<Algorithm, 'MD5'>) : await hash(data, algorithm) })
        }
        if (live) setHashes(out)
      } catch {
        if (live) { setHashes([]); toast('This file couldn’t be read. It may have moved, or be too large for this browser.', { tone: 'danger' }) }
      } finally { clearTimeout(slow); if (live) setBusy(false) }
    })()
    return () => { live = false; clearTimeout(slow) }
  }, [text, key, file, toast])
  const take = (f?: File) => { if (!f) return; if (f.size > MOST) toast(`${f.name} is ${formatSize(f.size)}. Files up to ${formatSize(MOST)} work here.`, { tone: 'danger' }); else setFile(f) }
  const want = cleanHash(expected), found = want ? hashes.find((h) => h.value === want) : undefined
  return (
    <ToolPage id={ID}>
      <Panes>
        <div className="stack">
          {file ? (
            <section className="card file-card" aria-label="File"><I.FileText size={24} /><div className="grow"><p className="set-label">{file.name}</p><p className="field-hint">{formatSize(file.size)}. Read on your device.</p></div><IconButton label="Close file" icon={I.X} onClick={() => setFile(null)} /></section>
          ) : <TextPane label="Your text" value={text} onChange={setText} files={false} placeholder="Type or paste text. Spaces and line breaks count" />}
          <section className="card" aria-label="More" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]) }}>
            <Button icon={I.Upload} onClick={() => picker.current?.click()}>{file ? 'Choose another file' : 'Hash a file instead'}</Button>
            <input ref={picker} type="file" hidden aria-label="File to hash" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
            <Field label="Compare with" htmlFor="hash-want" hint="Paste the checksum from a download page."><input id="hash-want" className="input code-input" value={expected} onChange={(e) => setExpected(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field>
            <div role="status">{want && !busy && (found ? <Notice tone="success">The same: this is its {found.algorithm}.</Notice> : <Notice tone="danger">Not the same as any of these. The text or file is different, or the checksum is of another kind.</Notice>)}</div>
            <Field label="Key (HMAC)" htmlFor="hash-key" hint="Optional. With a key, only someone who has it can make the same hash."><input id="hash-key" className="input code-input" value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field>
          </section>
        </div>
        <section className="card" aria-label="Hashes" aria-busy={busy}>
          <div className="card-head"><h2>{key ? 'HMAC' : 'Hashes'}</h2><Tick label="Capitals" checked={upper} onChange={setUpper} /></div>
          <dl className="values">
            {list.map((a) => { const v = hashes.find((h) => h.algorithm === a)?.value ?? ''; return <ValueRow key={a} name={a} value={busy ? '' : upper ? v.toUpperCase() : v} hint={busy ? 'Working…' : WEAK.includes(a) && !key ? 'Fine for finding a damaged download. Not safe for security.' : undefined} /> })}
          </dl>
          <p className="field-hint">Don’t store passwords as any of these. Use Argon2, scrypt or bcrypt, which are slow on purpose.</p>
        </section>
      </Panes>
    </ToolPage>
  )
}
