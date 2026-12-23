import { useCallback } from 'react'
import { Choice, oneOf, TextTool } from '@/components/kit'
import { readCurl, toFetch, toPython } from '@/lib/curl'
import { useSaved } from '@/lib/store'

const TO = [['fetch', 'JavaScript (fetch)'], ['python', 'Python (requests)']] as const
const EXAMPLE = `curl 'https://api.example.com/v1/orders' \\\n  -H 'Authorization: Bearer YOUR_TOKEN' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{"sku":"MUG-01","quantity":2}'`
export default function CurlToCode() {
  const [saved, setTo] = useSaved<string>('curl-to', 'fetch'), to = oneOf(TO, saved)
  const work = useCallback((text: string) => { const r = readCurl(text); return { text: to === 'python' ? toPython(r) : toFetch(r), notes: r.notes, info: `${r.method} ${r.url}` } }, [to])
  return <TextTool id="curl-to-code" input="cURL command" output="Code" placeholder="In your browser’s Network panel, right-click a request and choose Copy as cURL (bash)" example={EXAMPLE} file={to === 'python' ? 'request.py' : 'request.js'} work={work} options={<Choice label="Write" value={to} options={TO} onChange={setTo} />} />
}
