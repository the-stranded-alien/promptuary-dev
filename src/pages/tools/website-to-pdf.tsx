import { useMemo } from 'react'
import * as I from '@/icons'
import { Choice, NumberField, oneOf, Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button, Field, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'
import { webAddress, websiteCommand } from '@/lib/website'

const ID = 'website-to-pdf', PAPER = [['A4', 'A4'], ['Letter', 'Letter']] as const
export default function WebsiteToPdf() {
  const copy = useCopy()
  const [text, setText] = useDraft(ID, ''), [skip, setSkip] = useDraft(`${ID}:skip`, ''), [most, setMost] = useDraft(`${ID}:most`, 5000), [old, setOld] = useDraft<boolean>(`${ID}:old`, false), [whole, setWhole] = useDraft<boolean>(`${ID}:whole`, false)
  const [p, setPaper] = useSaved<string>('site-paper', 'A4'), [small, setSmall] = useSaved('site-small', false), paper = oneOf(PAPER, p)
  const read = useMemo(() => (text.trim() ? attempt(() => webAddress(text)) : null), [text]), address = read?.ok ? read.value : 'https://example.com/docs/', path = new URL(address).pathname
  const run = websiteCommand({ address, skip, most, old, small, whole, paper })
  return (
    <ToolPage id={ID}>
      <Notice>A browser doesn’t let one website read another, and Dev has no server to do it for you. So this tool is a small program for your own computer. It uses the Chrome you already have, and talks only to the website you name.</Notice>
      <div className="panes">
        <section className="card" aria-label="Website"><h2>1. Which website?</h2>
          <Field label="Address" htmlFor="site-in" error={read && !read.ok ? read.problem.message : null} hint="The start of the documentation, a guide or a whole website."><input id="site-in" className="input code-input" type="url" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://example.com/docs/" spellCheck={false} autoComplete="off" autoCapitalize="off" /></Field>
          <Options><Choice label="Paper" value={paper} options={PAPER} onChange={setPaper} /><NumberField label="Most pages" min={1} max={20000} value={most} onChange={setMost} /></Options>
          {path !== '/' && <Tick label={`Also pages outside ${path}`} checked={whole} onChange={setWhole} />}
          <Tick label="Also older versions of the same pages" checked={old} onChange={setOld} /><Tick label="Smaller file, without bookmarks and marks for screen readers" checked={small} onChange={setSmall} />
          <Field label="Leave out" htmlFor="site-skip" hint="Optional. Pages with these words in their address, separated by commas."><input id="site-skip" className="input" value={skip} onChange={(e) => setSkip(e.target.value.replace(/[^\p{L}\p{N}.,/ _-]/gu, ''))} placeholder="changelog, blog" autoComplete="off" /></Field>
        </section>
        <div className="stack">
          <section className="card" aria-label="Get the program"><h2>2. Get the program</h2><p>One file, with nothing to install beside it. You need <a className="text-link" href="https://nodejs.org" target="_blank" rel="noopener">Node 22 or newer<span className="sr-only"> (opens in a new tab)</span></a> and Chrome, Edge, Brave or Chromium.</p><div className="inline wrap"><a className="btn btn-primary btn-md" href="/website-to-pdf.mjs" download><I.Download size={16} />Download</a><a className="btn btn-ghost btn-md" href="/website-to-pdf.mjs" target="_blank" rel="noopener">Read its code<span className="sr-only"> (opens in a new tab)</span></a></div></section>
          <section className="card" aria-label="Run it"><div className="card-head"><h2>3. Run it</h2><Button size="sm" variant="primary" icon={I.Copy} onClick={() => void copy(run, 'Command copied.')}>Copy</Button></div><p className="muted">In a terminal, in the folder with the download:</p><pre className="plain" tabIndex={0} aria-label="Command">{run}</pre><p className="field-hint">Add <code>--list</code> first to see which pages it would take.</p></section>
        </div>
      </div>
      <section className="card" aria-label="What you get"><h2>What you get</h2><ul className="points"><li>One PDF of every page, in the order of the website’s own menu, with a contents page and bookmarks.</li><li>A website of more than 500 pages becomes several PDFs, with -1, -2, -3 and so on in their names. Merge them in that order if you want one. Links from one file to another open the website.</li><li>Links between its pages lead inside the PDF. Code keeps its colours, and tabs are shown one after another.</li><li>Pages are found through the sitemap, the menu, or by following links when there’s neither. Menus, banners and buttons are left out.</li><li>It follows the website’s robots.txt. Large websites take a while, and what you make is for your own reading: the words still belong to their authors.</li></ul></section>
    </ToolPage>
  )
}
