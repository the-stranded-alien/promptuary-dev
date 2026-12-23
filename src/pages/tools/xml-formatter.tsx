import { useCallback } from 'react'
import { Choice, oneOf, TextTool, Tick } from '@/components/kit'
import { plural } from '@/lib/problem'
import { useSaved } from '@/lib/store'
import { formatXml, xmlToJson } from '@/lib/xml'
import { writeJson } from '@/lib/json'

const AS = [['2', 'XML, 2 spaces'], ['4', 'XML, 4 spaces'], ['tab', 'XML, tabs'], ['0', 'XML on one line'], ['json', 'JSON']] as const
const EXAMPLE = '<?xml version="1.0"?><catalog><book id="b1"><title>Dune</title><price currency="EUR">8.50</price></book><book id="b2"><title>Emma</title><price currency="EUR">5</price></book></catalog>'
export default function XmlFormatter() {
  const [savedAs, setAs] = useSaved<string>('xml-as', '2'), [comments, setComments] = useSaved('xml-comments', true)
  const as = oneOf(AS, savedAs)
  const work = useCallback((text: string) => { const x = formatXml(text, { indent: as === 'tab' ? '\t' : ' '.repeat(as === 'json' ? 2 : Number(as)), comments }); return { text: as === 'json' ? writeJson(xmlToJson(text)) : x.text, info: `Well-formed XML. ${plural(x.tags, 'tag')}.${as === 'json' ? ' @ marks attributes.' : ''}` } }, [as, comments])
  return <TextTool id="xml-formatter" input="Your XML" output="Result" placeholder="Paste XML, SVG, an RSS feed or a sitemap" example={EXAMPLE} file={as === 'json' ? 'converted.json' : 'formatted.xml'} json={as === 'json'} work={work}
    options={<><Choice label="Write as" value={as} options={AS} onChange={setAs} />{as !== 'json' && <Tick label="Keep comments" checked={comments} onChange={setComments} />}</>} />
}
