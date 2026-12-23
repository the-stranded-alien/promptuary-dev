import { useDeferredValue, useMemo } from 'react'
import * as I from '@/icons'
import { openWith } from '@/components/kit'
import { Button } from '@/components/ui'
import { detect } from '@/lib/detect'
import { useDraft } from '@/lib/drafts'
import { Link } from '@/lib/router'
import { GROUPS, toolById, TOOLS } from '@/lib/tools'

const NOTES: Record<string, string> = {
  Data: 'Read it, fix it, change its format.', Text: 'Compare, search and encode.', 'Security and IDs': 'Tokens, checksums and unique names.', 'Time and colour': 'Read values made for computers.',
}

export default function Home() {
  const [text, setText] = useDraft('home', '')
  const later = useDeferredValue(text)
  const guesses = useMemo(() => detect(later), [later])
  return (
    <div className="home">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-words">
          <h1 id="hero-title">Paste it here. It goes nowhere else.</h1>
          <p className="hero-sub">Developer tools for the tokens, logs and customer data you’d never give to an unknown website.</p>
          <p className="hero-proof"><I.Lock size={16} />Runs on your device. Nothing is uploaded.</p>
        </div>
        <div className="paste">
          <label htmlFor="paste">Not sure which tool? Paste what you have</label>
          <textarea id="paste" className="mono" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder="JSON, a token, a timestamp, a colour, a cron line…" />
          <div className="paste-foot" role="status">
            {guesses.length === 0 ? <p>Dev will suggest a tool for it.</p> : (
              <>
                <p>Looks like <b>{guesses[0].what}</b>.</p>
                <div className="paste-actions">
                  {guesses.map((g, i) => <Button key={g.tool} size="sm" variant={i ? 'secondary' : 'primary'} icon={toolById(g.tool)!.icon} onClick={() => openWith(g.tool, text)}>{g.action}</Button>)}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
      {GROUPS.map((g) => (
        <section key={g} className="tool-group" aria-labelledby={`g-${g.replace(/\W+/g, '-')}`}>
          <div className="tool-group-head"><h2 id={`g-${g.replace(/\W+/g, '-')}`}>{g}</h2><p className="muted">{NOTES[g]}</p></div>
          <ul className="tool-grid">
            {TOOLS.filter((t) => t.group === g).map((t) => (
              <li key={t.id}>
                <Link href={`/${t.id}`} className="tool-card">
                  <span className="tool-card-icon"><t.icon size={20} /></span>
                  <span className="tool-card-text"><span className="tool-card-name">{t.name}</span><span className="tool-card-blurb">{t.blurb}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
