// Runs after the build: writes dist/sw.js with the files to keep offline, and the list of this
// build's files that scripts/keep-previous-assets.mjs reads on the next deploy.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const assets = readdirSync('dist/assets').sort().map((f) => `/assets/${f}`)
const size = (f) => readFileSync(`dist${f}`).length
// Fonts for other alphabets are kept when first used
const later = (f) => /-(cyrillic|greek|vietnamese|latin-ext)[-\w]*\.woff2?$/.test(f)
const html = readFileSync('dist/index.html', 'utf8')
const entry = assets.filter((f) => html.includes(f))
const css = entry.filter((f) => f.endsWith('.css')).map((f) => readFileSync(`dist${f}`, 'utf8')).join('')
if (entry.length < 2 || !css) throw new Error('dist/index.html has no script or styles. Run vite build first.')
const fonts = assets.filter((f) => /\/(inter|jetbrains-mono)-latin-wght[-\w]*\.woff2$/.test(f))
if (fonts.length !== 2) throw new Error('The two interface fonts were not found')
const files = ['/', '/theme.js', '/favicon.svg', '/icon-192.png', '/manifest.webmanifest', ...entry, ...fonts]
const tools = [...assets.filter((f) => !files.includes(f) && !later(f)), '/website-to-pdf.mjs']
const hash = createHash('sha256').update(html)
for (const f of assets) hash.update(f)
hash.update(readFileSync('dist/website-to-pdf.mjs'))
hash.update(readFileSync('src/sw.js'))
const id = hash.digest('hex').slice(0, 12)
const worker = readFileSync('src/sw.js', 'utf8').replace('__BUILD_ID__', id).replace("['__FILES__']", JSON.stringify(files)).replace("['__TOOLS__']", JSON.stringify(tools))
if (/__(BUILD_ID|FILES|TOOLS)__/.test(worker)) throw new Error("src/sw.js has changed: its placeholders weren't filled in.")
writeFileSync('dist/sw.js', worker)
writeFileSync('dist/asset-manifest.json', JSON.stringify({ build: id, assets: assets.map((f) => f.slice(1)) }))
const kb = (list) => Math.round(list.reduce((n, f) => n + size(f === '/' ? '/index.html' : f), 0) / 1024)
console.log(`Offline copy ${id}: ${files.length} files, ${kb(files)} KB, then ${tools.length} files for the tools, ${kb(tools)} KB`)
