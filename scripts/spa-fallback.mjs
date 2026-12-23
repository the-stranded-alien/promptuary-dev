// GitHub Pages serves static files only. Give every app route its own index.html (so deep links
// and refreshes work, with its own title and description), a 404.html fallback and a sitemap.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SITE = 'https://dev.promptuary.in'
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export function appTools() {
  const text = (line, key) => { const m = line.match(new RegExp(`${key}: (?:'((?:[^'\\\\]|\\\\.)*)'|"([^"]*)")`)); return (m?.[1] ?? m?.[2] ?? '').replace(/\\'/g, "'") }
  return read('../src/lib/tools.ts').split(/(?=\{ id: ')/).slice(1).map((l) => ({ id: text(l, 'id'), name: text(l, 'name'), blurb: text(l, 'blurb') }))
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = new URL('../dist/', import.meta.url).pathname
  const index = readFileSync(join(dist, 'index.html'), 'utf8')
  const tools = appTools(), aliases = JSON.parse(read('../src/lib/aliases.json'))
  const page = (tool, path) => {
    let html = index.replace('<link rel="canonical" href="https://dev.promptuary.in/"', `<link rel="canonical" href="${SITE}/${path}"`)
    if (tool) {
      const swaps = [
        [/<title>[^<]*<\/title>/, `<title>${esc(tool.name)} · Dev</title>`],
        [/(<meta name="description" content=")[^"]*/, `$1${esc(tool.blurb)} Free, in your browser. Nothing is uploaded.`],
        [/(<meta property="og:title" content=")[^"]*/, `$1${esc(tool.name)} · Promptuary Dev`],
        [/(<meta property="og:description" content=")[^"]*/, `$1${esc(tool.blurb)}`],
      ]
      for (const [from, to] of swaps) {
        if (!from.test(html)) throw new Error(`index.html has changed: ${from} not found`)
        html = html.replace(from, to)
      }
    }
    return html
  }
  const write = (route, html) => { mkdirSync(join(dist, route), { recursive: true }); writeFileSync(join(dist, route, 'index.html'), html) }
  for (const tool of tools) {
    if (!tool.name || !tool.blurb) throw new Error(`No name or description for ${tool.id}`)
    write(tool.id, page(tool, `${tool.id}/`))
  }
  for (const [alias, id] of Object.entries(aliases)) write(alias, page(tools.find((t) => t.id === id), `${id}/`))
  writeFileSync(join(dist, '404.html'), index)
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...tools.map((t) => `${t.id}/`)].map((p) => `  <url><loc>${SITE}/${p}</loc></url>`).join('\n')}\n</urlset>\n`)
  writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`)
  console.log(`Pages: ${tools.length} tools, ${Object.keys(aliases).length} other addresses, sitemap and 404.html`)
}
