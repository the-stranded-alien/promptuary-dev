import { useCallback } from 'react'
import { Choice, oneOf, TextTool } from '@/components/kit'
import { useDraft } from '@/lib/drafts'
import { fromData, readJson, toData, writeJson } from '@/lib/json'
import { useSaved } from '@/lib/store'
import { LANGS, toSchema, toStructs, toTypeScript } from '@/lib/types'

const ID = 'json-to-typescript'
const EXAMPLE = '{\n  "total": 2,\n  "users": [\n    { "id": 1, "name": "Asha", "home": { "city": "Pune" } },\n    { "id": 2, "name": null, "tags": ["admin"] }\n  ]\n}'
const STYLES = [['interface', 'Interfaces'], ['type', 'Types']] as const
const FILES = { typescript: 'types.ts', go: 'types.go', rust: 'types.rs', python: 'types.py', schema: 'schema.json' }
export default function JsonToTypes() {
  const [savedLang, setLang] = useSaved<string>('types-lang', 'typescript'), [savedStyle, setStyle] = useSaved<string>('types-style', 'interface'), [name, setName] = useDraft(`${ID}:name`, 'Root')
  const lang = oneOf(LANGS, savedLang), style = oneOf(STYLES, savedStyle)
  const work = useCallback((text: string) => { const data = toData(readJson(text, { lenient: true }).root); return { text: lang === 'typescript' ? toTypeScript(data, { root: name, style }) : lang === 'schema' ? writeJson(fromData(toSchema(data))) : toStructs(data, lang, name) } }, [lang, style, name])
  return <TextTool id={ID} input="Your JSON" output={LANGS.find(([l]) => l === lang)![1]} placeholder="Paste JSON. More items in a list make better types" example={EXAMPLE} file={FILES[lang]} json={lang === 'schema'} work={work}
    options={<><Choice label="Language" value={lang} options={LANGS} onChange={setLang} />{lang === 'typescript' && <Choice label="Write as" value={style} options={STYLES} onChange={setStyle} />}{lang !== 'schema' && <label className="choice"><span>Name</span><input className="input" size={12} value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} autoComplete="off" /></label>}</>} />
}
