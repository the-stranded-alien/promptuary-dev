import { useCallback } from 'react'
import { Choice, oneOf, TextTool } from '@/components/kit'
import { useSaved } from '@/lib/store'
import { DIALECTS, formatSql, shrinkSql } from '@/lib/sql'

const WORDS = [['upper', 'CAPITALS'], ['lower', 'lower case'], ['preserve', 'As they are']] as const, SHAPES = [['2', '2 spaces'], ['4', '4 spaces'], ['0', 'One line']] as const
const EXAMPLE = "select c.name, count(o.id) as orders, sum(o.total) as spent from customers c left join orders o on o.customer_id = c.id where c.country in ('IN','DE') and o.placed_at >= '2026-01-01' group by c.name having count(o.id) > 3 order by spent desc limit 20;"
export default function SqlFormatter() {
  const [d, setDialect] = useSaved<string>('sql-dialect', 'sql'), [w, setWords] = useSaved<string>('sql-words', 'upper'), [i, setIndent] = useSaved<string>('sql-indent', '2')
  const dialect = oneOf(DIALECTS, d), words = oneOf(WORDS, w), indent = oneOf(SHAPES, i)
  const work = useCallback((text: string) => ({ text: indent === '0' ? shrinkSql(text) : formatSql(text, dialect, { indent: Number(indent), words }) }), [dialect, words, indent])
  return <TextTool id="sql-formatter" input="Your SQL" output="Result" placeholder="Paste a query" example={EXAMPLE} file="formatted.sql" work={work}
    options={<><Choice label="Database" value={dialect} options={DIALECTS} onChange={setDialect} /><Choice label="Indent" value={indent} options={SHAPES} onChange={setIndent} />{indent !== '0' && <Choice label="Keywords" value={words} options={WORDS} onChange={setWords} />}</>} />
}
