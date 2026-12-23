import { format, type KeywordCase, type SqlLanguage } from 'sql-formatter'
import { Problem } from './problem'

export const DIALECTS = [['sql', 'Standard SQL'], ['postgresql', 'PostgreSQL'], ['mysql', 'MySQL'], ['mariadb', 'MariaDB'], ['sqlite', 'SQLite'], ['transactsql', 'SQL Server'], ['plsql', 'Oracle'], ['bigquery', 'BigQuery'], ['snowflake', 'Snowflake'], ['redshift', 'Redshift'], ['spark', 'Spark'], ['duckdb', 'DuckDB']] as const satisfies readonly (readonly [SqlLanguage, string])[]
export type Dialect = (typeof DIALECTS)[number][0]

export function formatSql(text: string, language: Dialect, { indent = 2, words = 'upper' as KeywordCase } = {}): string {
  try { return format(text, { language, tabWidth: indent, keywordCase: words, dataTypeCase: words, functionCase: 'preserve', linesBetweenQueries: 1 }) } catch (e) {
    const m = /line (\d+) column (\d+)/i.exec((e as Error).message)
    if (!m) throw new Problem('This can’t be read as SQL. Try another database in the list.')
    const at = text.split('\n').slice(0, Number(m[1]) - 1).reduce((n, l) => n + l.length + 1, 0) + Number(m[2]) - 1
    throw new Problem('This can’t be read here. Look for a missing quote or bracket, or choose your database in the list.', text, Math.min(at, text.length))
  }
}

/** On one line, without comments. Quoted text, and $$ bodies, stay as they are. */
export function shrinkSql(text: string): string {
  const part = /('(?:[^'\\]|\\[^]|'')*'|"(?:[^"]|"")*"|`[^`]*`|(\$\w*\$)[^]*?\2)|(--[^\n]*|\/\*(?!\+)[^]*?\*\/)|\s+/g
  return text.replace(part, (_all, quoted: string | undefined) => quoted ?? ' ').replace(/('(?:[^'\\]|\\[^]|'')*'|"(?:[^"]|"")*"|`[^`]*`|(\$\w*\$)[^]*?\2)| {2,}| (?=[,;)])/g, (all, quoted: string | undefined) => quoted ?? (all.length > 1 ? ' ' : '')).trim()
}
