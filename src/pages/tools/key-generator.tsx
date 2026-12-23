import { useState } from 'react'
import * as I from '@/icons'
import { Choice, oneOf, Options, ToolPage, useCopy } from '@/components/kit'
import { Button, Field, IconButton, Notice } from '@/components/ui'
import { downloadBlob } from '@/lib/files'
import { KEY_KINDS, makeKeys, type Keys } from '@/lib/keys'
import { useSaved } from '@/lib/store'

const FORMATS = [['ssh', 'SSH (OpenSSH)'], ['pem', 'PEM (TLS, tokens)']] as const
export default function KeyGenerator() {
  const copy = useCopy()
  const [k, setKind] = useSaved<string>('key-kind', 'ed25519'), [f, setFormat] = useSaved<string>('key-format', 'ssh'), kind = oneOf(KEY_KINDS, k), format = oneOf(FORMATS, f)
  const [comment, setComment] = useState(''), [keys, setKeys] = useState<{ made: Keys; kind: string } | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('')
  const make = async () => { setBusy(true); setWrong(''); try { setKeys({ made: await makeKeys(kind, comment.trim()), kind }) } catch { setWrong('This browser can’t make this kind of key. Try another kind, or a newer browser.') } finally { setBusy(false) } }
  const name = keys ? (format === 'ssh' ? `id_${keys.kind.replace(/\d{4}$/, '').replace('p256', 'ecdsa')}` : 'private.pem') : '', publicName = format === 'ssh' ? `${name}.pub` : 'public.pem'
  const show = (label: string, text: string, file: string) => <section className="card" aria-label={label}><div className="card-head"><h2>{label}</h2><div className="inline"><IconButton label={`Download ${label.toLowerCase()}`} icon={I.Download} onClick={() => downloadBlob(new Blob([text]), file)} /><Button size="sm" icon={I.Copy} onClick={() => void copy(text)}>Copy</Button></div></div><pre className="plain" tabIndex={0} aria-label={`${label}, text`}>{text}</pre></section>
  return (
    <ToolPage id="key-generator">
      <section className="card" aria-label="Settings"><Options><Choice label="Kind" value={kind} options={KEY_KINDS} onChange={(v) => setKind(v)} /><Choice label="Format" value={format} options={FORMATS} onChange={setFormat} /></Options>
        <Field label="Comment" htmlFor="key-comment" hint="Optional. Helps to tell SSH keys apart."><input id="key-comment" className="input" value={comment} onChange={(e) => setComment(e.target.value.replace(/[\r\n]/g, ''))} placeholder="me@laptop" autoComplete="off" /></Field>
        <Button variant="primary" icon={I.KeyPair} busy={busy} onClick={() => void make()}>{keys ? 'Make another pair' : 'Make a key pair'}</Button>{wrong && <Notice tone="danger">{wrong}</Notice>}</section>
      {keys && <><Notice tone="warning">Keep the private key to yourself. It isn’t saved here, and has no passphrase: add one with <code>ssh-keygen -p -f {name}</code>.</Notice><div className="panes">{show('Public key', format === 'ssh' ? keys.made.sshPublic : keys.made.publicPem, publicName)}{show('Private key', format === 'ssh' ? keys.made.sshPrivate : keys.made.privatePem, name)}</div>{format === 'ssh' && <p className="muted wrap-any">Fingerprint: <span className="mono">{keys.made.fingerprint}</span>. Save the private key as ~/.ssh/{name}, and run <code>chmod 600 ~/.ssh/{name}</code>.</p>}</>}
    </ToolPage>
  )
}
