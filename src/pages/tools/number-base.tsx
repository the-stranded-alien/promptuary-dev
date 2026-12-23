import { useMemo } from 'react'
import { Choice, Options, Tick, ToolPage, ValueRow } from '@/components/kit'
import { Field } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { inBase, readNumber, stored } from '@/lib/numbers'
import { attempt } from '@/lib/problem'

const ID = 'number-base', BASES = [['10', 'Decimal (10)'], ['2', 'Binary (2)'], ['8', 'Octal (8)'], ['16', 'Hex (16)'], ['36', 'Base 36']] as const, BITS = [['8', '8 bits'], ['16', '16 bits'], ['32', '32 bits'], ['64', '64 bits']] as const
export default function NumberBase() {
  const [text, setText] = useDraft(ID, '3735928559'), [base, setBase] = useDraft<(typeof BASES)[number][0]>(`${ID}:base`, '10'), [bits, setBits] = useDraft<(typeof BITS)[number][0]>(`${ID}:bits`, '32'), [spaced, setSpaced] = useDraft<boolean>(`${ID}:spaced`, true)
  const result = useMemo(() => (text.trim() ? attempt(() => readNumber(text, Number(base))) : null), [text, base]), n = result?.ok ? result.value : null, held = n === null ? null : stored(n, Number(bits))
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Number"><Field label="Number" htmlFor="nb-in" error={result && !result.ok ? result.problem.message : null} hint="Whole numbers of any length. 0x, 0b and 0o at the start are understood."><input id="nb-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field><Options><Choice label="It’s written in" value={base} options={BASES} onChange={setBase} /><Tick label="Space out the digits" checked={spaced} onChange={setSpaced} /></Options></section>
      {n === null ? <p className="pane-empty">Type a number to see it in every base.</p> : <div className="panes">
        <section className="card" aria-label="In every base"><h2>In every base</h2><dl className="values"><ValueRow name="Decimal" value={inBase(n, 10, spaced)} /><ValueRow name="Hex" value={inBase(n, 16, spaced)} /><ValueRow name="Binary" value={inBase(n, 2, spaced)} /><ValueRow name="Octal" value={inBase(n, 8, spaced)} /><ValueRow name="Base 36" value={inBase(n, 36, false)} /></dl></section>
        <section className="card" aria-label="In a computer’s memory"><div className="card-head"><h2>In a computer’s memory</h2><Choice label="Size" value={bits} options={BITS} onChange={setBits} /></div>{held ? <dl className="values"><ValueRow name="Bytes" value={held.hex} hint="Two’s complement, largest byte first" /><ValueRow name="Signed" value={held.signed.toString()} /><ValueRow name="Unsigned" value={held.unsigned.toString()} /></dl> : <p className="muted">This number needs more than {bits} bits.</p>}</section>
      </div>}
    </ToolPage>
  )
}
