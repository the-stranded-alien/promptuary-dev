import { useState } from 'react'
import * as I from '@/icons'
import { Choice, NumberField, oneOf, Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button, Slider } from '@/components/ui'
import { passphrase, password, passwordBits, phraseBits, pin, secret, strength, type KeyForm } from '@/lib/secrets'
import { useSaved } from '@/lib/store'

const KINDS = [['password', 'Password'], ['phrase', 'Words'], ['key', 'API key or secret'], ['pin', 'PIN']] as const, FORMS = [['hex', 'Hex'], ['base64url', 'Base64, safe in links'], ['base64', 'Base64']] as const, BETWEEN = [['-', 'Hyphens'], [' ', 'Spaces'], ['.', 'Dots'], ['', 'Nothing']] as const
export default function PasswordGenerator() {
  const copy = useCopy()
  const [k, setKind] = useSaved<string>('pw-kind', 'password'), kind = oneOf(KINDS, k)
  const [length, setLength] = useSaved('pw-length', 20), [upper, setUpper] = useSaved('pw-upper', true), [digits, setDigits] = useSaved('pw-digits', true), [signs, setSigns] = useSaved('pw-signs', true), [clear, setClear] = useSaved('pw-clear', false)
  const [words, setWords] = useSaved('pw-words', 5), [join, setJoin] = useSaved<string>('pw-join', '-'), [caps, setCaps] = useSaved('pw-caps', false), [num, setNum] = useSaved('pw-number', false), [bytes, setBytes] = useSaved('pw-bytes', 32), [f, setForm] = useSaved<string>('pw-form', 'hex'), [prefix, setPrefix] = useState(''), [size, setSize] = useSaved('pw-pin', 6), [many, setMany] = useState(1)
  const fit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(n)))
  const form: KeyForm = oneOf(FORMS, f), o = { length: fit(length, 8, 64), upper, digits, signs, clear }, p = { words: fit(words, 3, 10), between: oneOf(BETWEEN, join), capitals: caps, number: num }, pinSize = fit(size, 4, 12), keyBytes = fit(bytes, 16, 64)
  // New ones when a setting changes, or by the button. They live only in this page
  const setup = JSON.stringify([kind, o, p, form, prefix, pinSize, keyBytes, many])
  const make = () => ({ setup, list: Array.from({ length: many }, () => (kind === 'password' ? password(o) : kind === 'phrase' ? passphrase(p) : kind === 'key' ? secret(keyBytes, form, prefix) : pin(pinSize))) })
  const [made, setMade] = useState(make)
  if (made.setup !== setup) setMade(make())
  const bits = kind === 'password' ? passwordBits(o) : kind === 'phrase' ? phraseBits(p) : kind === 'key' ? keyBytes * 8 : pinSize * Math.log2(10), s = strength(bits), text = made.list.join('\n')
  return (
    <ToolPage id="password-generator">
      <Options><Choice label="Kind" value={kind} options={KINDS} onChange={setKind} /><NumberField label="How many" min={1} max={100} value={many} onChange={setMany} /></Options>
      <section className="card" aria-label="Result">
        <ul className="secrets mono" aria-label="Made for you">{made.list.map((x, i) => <li key={i}><span>{x}</span></li>)}</ul>
        <div className="inline wrap"><Button variant="primary" icon={I.Copy} onClick={() => void copy(text)}>Copy</Button><Button icon={I.Refresh} onClick={() => setMade(make())}>Make another</Button></div>
        <div className="strength"><div className="strength-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (bits / 128) * 100)}%` }} className={s.good ? 'is-good' : 'is-poor'} /></div><p><b>{s.name}.</b> {s.about} <span className="muted">{Math.round(bits)} bits of chance.</span></p></div>
      </section>
      <section className="card" aria-label="Settings">
        {kind === 'password' && <><Slider label="Length" min={8} max={64} value={o.length} onChange={setLength} /><Options><Tick label="Capitals" checked={upper} onChange={setUpper} /><Tick label="Digits" checked={digits} onChange={setDigits} /><Tick label="Signs" checked={signs} onChange={setSigns} /><Tick label="Leave out look-alikes, such as l, 1 and O" checked={clear} onChange={setClear} /></Options></>}
        {kind === 'phrase' && <><Slider label="Words" min={3} max={10} value={p.words} onChange={setWords} /><Options><Choice label="Between them" value={p.between as string} options={BETWEEN} onChange={setJoin} /><Tick label="Capitals" checked={caps} onChange={setCaps} /><Tick label="Add a digit" checked={num} onChange={setNum} /></Options></>}
        {kind === 'key' && <><Slider label="Random bytes" min={16} max={64} step={8} value={keyBytes} onChange={setBytes} /><Options><Choice label="Write as" value={form} options={FORMS} onChange={setForm} /><label className="choice"><span>Starts with</span><input className="input" size={10} value={prefix} placeholder="sk_" onChange={(e) => setPrefix(e.target.value.slice(0, 20))} autoComplete="off" spellCheck={false} /></label></Options></>}
        {kind === 'pin' && <Slider label="Digits" min={4} max={12} value={pinSize} onChange={setSize} />}
        <p className="field-hint">Made by your browser’s own source of chance. Never saved, and gone when you leave the page.</p>
      </section>
    </ToolPage>
  )
}
