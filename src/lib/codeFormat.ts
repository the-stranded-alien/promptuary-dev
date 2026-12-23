import type { Plugin } from 'prettier'
import { format } from 'prettier/standalone'
import * as babel from 'prettier/plugins/babel'
import * as estree from 'prettier/plugins/estree'
import * as html from 'prettier/plugins/html'
import * as postcss from 'prettier/plugins/postcss'
import { Problem } from './problem'

export const LANGUAGES = [['html', 'HTML'], ['css', 'CSS'], ['scss', 'SCSS'], ['less', 'Less'], ['babel', 'JavaScript and JSX'], ['babel-ts', 'TypeScript'], ['vue', 'Vue']] as const
export type Language = (typeof LANGUAGES)[number][0]
export const EXTENSIONS: Record<Language, string> = { html: 'html', css: 'css', scss: 'scss', less: 'less', babel: 'js', 'babel-ts': 'ts', vue: 'vue' }

export async function formatCode(text: string, parser: Language, o: { tabWidth: number; useTabs: boolean; semi: boolean; singleQuote: boolean; printWidth: number }): Promise<string> {
  try { return await format(text, { parser, plugins: [babel, estree as Plugin, html, postcss], ...o }) } catch (e) {
    const x = e as Error & { loc?: { start: { line: number; column: number } } }
    const why = x.message.split('\n')[0].replace(/\s*\(\d+:\d+\)\s*$/, '').replace(/^SyntaxError: /, '').replace(/^CssSyntaxError: /, '')
    if (!x.loc) throw new Problem(why)
    const at = text.split('\n').slice(0, x.loc.start.line - 1).reduce((n, l) => n + l.length + 1, 0) + Math.max(0, x.loc.start.column - 1)
    throw new Problem(/[.!?]$/.test(why) ? why : `${why}.`, text, Math.min(at, text.length))
  }
}
