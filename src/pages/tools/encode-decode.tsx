import { useDeferredValue, useMemo } from 'react'
import * as I from '@/icons'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage } from '@/components/kit'
import { Button } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { decode, encode, type Decoded, type Encoding } from '@/lib/encode'
import { attempt } from '@/lib/problem'
import { useSaved } from '@/lib/store'

const ID = 'encode-decode'
const KINDS = [['base64', 'Base64'], ['base64url', 'Base64 for URLs'], ['url', 'URL (percent)'], ['html', 'HTML'], ['hex', 'Hex'], ['unicode', 'Unicode escapes (\\u)']] as const
const WAYS = [['encode', 'Encode'], ['decode', 'Decode']] as const
const PLAIN = 'Café & crème: 100% “fresh”'

export default function EncodeDecode() {
  const [text, setText] = useDraft(ID, '')
  const [savedAs, setAs] = useSaved<string>('encode-as', 'base64')
  const [savedWay, setWay] = useSaved<string>('encode-way', 'encode')
  const [plus, setPlus] = useSaved('encode-plus', true)
  const as: Encoding = KINDS.find(([k]) => k === savedAs)?.[0] ?? 'base64', way = savedWay === 'decode' ? 'decode' : 'encode'
  const later = useDeferredValue(text)
  const result = useMemo(() => (later ? attempt((): Decoded => (way === 'encode' ? { text: encode(later, as) } : decode(later, as, { plus }))) : null), [later, as, way, plus])
  const done = result?.ok ? result.value : null
  const name = KINDS.find(([k]) => k === as)![1]
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="Do" value={way} options={WAYS} onChange={setWay} />
        <Choice label="Format" value={as} options={KINDS} onChange={setAs} />
        <Button icon={I.Swap} onClick={() => { setWay(way === 'encode' ? 'decode' : 'encode'); if (done && !done.note) setText(done.text) }}>Swap</Button>
        {as === 'url' && way === 'decode' && <Tick label="Read + as a space" checked={plus} onChange={setPlus} />}
      </Options>
      <Panes>
        <TextPane label={way === 'encode' ? 'Your text' : `Your ${name}`} value={text} onChange={setText} placeholder="Paste here, or drop a text file" example={way === 'encode' ? PLAIN : encode(PLAIN, as)} problem={result && !result.ok ? result.problem : null} />
        <ResultPane label={way === 'encode' ? name : 'Text'} text={done?.text ?? ''} from={ID} file={way === 'encode' ? 'encoded.txt' : 'decoded.txt'} notes={done?.note ? [done.note] : []}
          empty={result && !result.ok ? 'Fix the mistake on the left, and the result appears here.' : 'The result appears here as you type.'} />
      </Panes>
    </ToolPage>
  )
}
