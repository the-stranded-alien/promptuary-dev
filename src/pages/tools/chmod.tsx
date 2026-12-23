import { useMemo } from 'react'
import { ToolPage, ValueRow } from '@/components/kit'
import { Button, Field, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { letters, modeWarnings, octal, readMode } from '@/lib/numbers'
import { attempt } from '@/lib/problem'

const ID = 'chmod', WHO = [['Owner', 6], ['Group', 3], ['Everyone else', 0]] as const, WHAT = [['Read', 4], ['Write', 2], ['Run', 1]] as const, EXTRA = [['Run as the owner (setuid)', 0o4000], ['Run as the group (setgid)', 0o2000], ['Only owners delete (sticky)', 0o1000]] as const
const TRY = [['644', 'Files'], ['755', 'Folders and scripts'], ['600', 'Private keys'], ['700', 'Private folders']]
export default function Chmod() {
  const [text, setText] = useDraft(ID, '755'), result = useMemo(() => (text.trim() ? attempt(() => readMode(text)) : null), [text]), mode = result?.ok ? result.value : null
  const flip = (bit: number) => setText(octal((mode ?? 0) ^ bit))
  return (
    <ToolPage id={ID}><div className="panes">
      <section className="card" aria-label="Permissions"><Field label="Permissions" htmlFor="ch-in" error={result && !result.ok ? result.problem.message : null} hint="755, rwxr-xr-x or u=rwx,go=rx"><input id="ch-in" className="input code-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field>
        <table className="mode"><thead><tr><td />{WHAT.map(([w]) => <th key={w} scope="col">{w}</th>)}</tr></thead><tbody>{WHO.map(([who, shift]) => <tr key={who}><th scope="row">{who}</th>{WHAT.map(([what, bit]) => <td key={what}><input type="checkbox" aria-label={`${who}: ${what.toLowerCase()}`} checked={!!((mode ?? 0) & (bit << shift))} onChange={() => flip(bit << shift)} /></td>)}</tr>)}</tbody></table>
        {EXTRA.map(([name, bit]) => <label key={bit} className="check-row"><input type="checkbox" checked={!!((mode ?? 0) & bit)} onChange={() => flip(bit)} />{name}</label>)}</section>
      <div className="stack"><section className="card" aria-label="Result">{mode === null ? <p className="pane-empty">Choose permissions to see the command.</p> : <><dl className="values"><ValueRow name="Number" value={octal(mode)} /><ValueRow name="Letters" value={letters(mode)} /><ValueRow name="Command" value={`chmod ${octal(mode)} file`} /></dl>{modeWarnings(mode).map((w) => <Notice key={w} tone="warning">{w}</Notice>)}</>}</section>
        <section className="card" aria-label="Common choices"><h2>Common choices</h2><div className="inline wrap">{TRY.map(([m, name]) => <Button key={m} size="sm" onClick={() => setText(m)}>{name} ({m})</Button>)}</div></section></div>
    </div></ToolPage>
  )
}
