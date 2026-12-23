import { useEffect, useState } from 'react'
import { Choice, oneOf, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { EXTENSIONS, formatCode, LANGUAGES } from '@/lib/codeFormat'
import { useDraft } from '@/lib/drafts'
import { Problem } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'code-formatter', INDENTS = [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']] as const
const EXAMPLE = '<section class="card"><h2>Hello</h2><p>A <b>short</b> note.</p><button onclick="send({to:\'you\'})">Send</button></section><style>.card{padding:16px;border-radius:12px}</style><script>function send(m){console.log(m.to)}</script>'
export default function CodeFormatter() {
  const [text, setText] = useDraft(ID, '')
  const [l, setLanguage] = useSaved<string>('code-language', 'html'), [i, setIndent] = useSaved<string>('code-indent', '2'), [semi, setSemi] = useSaved('code-semi', true), [single, setSingle] = useSaved('code-single', false)
  const language = oneOf(LANGUAGES, l), indent = oneOf(INDENTS, i), script = language.startsWith('babel') || language === 'vue'
  const [state, setState] = useState<{ text: string; problem: Problem | null }>({ text: '', problem: null })
  useEffect(() => {
    let live = true
    const wait = setTimeout(() => {
      if (!text.trim()) { setState({ text: '', problem: null }); return }
      formatCode(text, language, { tabWidth: indent === '4' ? 4 : 2, useTabs: indent === 'tab', semi, singleQuote: single, printWidth: 100 }).then((t) => { if (live) setState({ text: t, problem: null }) }, (e: unknown) => { if (live) setState({ text: '', problem: e instanceof Problem ? e : new Problem('This code couldn’t be read. Check the language.') }) })
    }, 150)
    return () => { live = false; clearTimeout(wait) }
  }, [text, language, indent, semi, single])
  return (
    <ToolPage id={ID}>
      <Options><Choice label="Language" value={language} options={LANGUAGES} onChange={setLanguage} /><Choice label="Indent" value={indent} options={INDENTS} onChange={setIndent} />{script && <><Tick label="Semicolons" checked={semi} onChange={setSemi} /><Tick label="Single quotes" checked={single} onChange={setSingle} /></>}</Options>
      <Panes>
        <TextPane label="Your code" value={text} onChange={setText} placeholder="Paste HTML, CSS, JavaScript or TypeScript" example={language === 'html' ? EXAMPLE : undefined} problem={state.problem} />
        <ResultPane label="Result" text={state.text} from={ID} file={`formatted.${EXTENSIONS[language]}`} empty={state.problem ? 'Fix the mistake on the left, and the result appears here.' : 'The tidy version appears here.'} />
      </Panes>
    </ToolPage>
  )
}
