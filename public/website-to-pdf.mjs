#!/usr/bin/env node
/**
 * Turns a whole documentation website into one PDF, with bookmarks and working links.
 * A very large website becomes several: name-1.pdf, name-2.pdf and so on.
 *
 *   node website-to-pdf.mjs https://example.com/docs/
 *
 * Needs Node 22 or newer and Google Chrome (or Chromium, Edge or Brave). Nothing to install, and it
 * talks only to the website you name. From https://dev.promptuary.in/website-to-pdf
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, openSync, closeSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'

const HELP = `Turns a documentation website into one PDF.

  node website-to-pdf.mjs <address> [options]

  --out <file>       name of the PDF (from the website's name if left out)
  --under <path>     take only pages below this path, such as /docs/ (from the address)
  --skip <words>     leave out addresses with these words, separated by commas: v1,changelog
  --all-versions     also take the older versions of the same documentation
  --max <number>     most pages to take (5000)
  --per-file <n>     most website pages in one PDF (500). A larger website becomes
                     name-1.pdf, name-2.pdf and so on
  --paper <size>     A4 or Letter (A4)
  --tabs <number>    pages to open at once, 1 to 8 (4)
  --small            a smaller file, without bookmarks and the marks that screen readers use
  --list             only show which pages would be taken
  --chrome <file>    where Chrome is, if it isn't found
`
/** Chrome can't print a very large document, so a large website becomes several files of `most` pages. Very heavy pages make a file full sooner. */
export function shareOut(sizes, most = 500, heavy = 60_000_000) {
  const parts = []
  let from = 0, weight = 0
  sizes.forEach((size, i) => { if (i > from && (i - from >= most || weight + size > heavy)) { parts.push([from, i]); from = i; weight = 0 } weight += size })
  if (sizes.length) parts.push([from, sizes.length])
  return parts
}
export const numbered = (file, n) => file.replace(/(\.pdf)?$/i, (end) => `-${n}${end || '.pdf'}`)

// Someone may stop reading, as in `--list | head`. The work still ends properly
process.stdout.on('error', () => {})
const say = (s) => process.stdout.write(`${s}\n`)
const stop = (s) => { process.stderr.write(`${s}\n`); process.exit(1) }

// ---------------------------------------------------------------- which pages
const FILES = /\.(?!html?$|php$|aspx?$|md$)[a-z\d]{1,5}$/i
export const tidy = (href) => { const u = new URL(href); u.hash = ''; u.search = ''; u.pathname = u.pathname.replace(/\/index\.html?$/, '/'); return u.href }
const key = (href) => tidy(href).replace(/\/$/, '').replace(/\.html?$/, '')
export const xmlWords = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').trim()

/** The rules in robots.txt for everybody: the longest rule that fits decides. */
export function readRobots(text) {
  const rules = [], maps = []
  let ours = false, naming = false
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(#.*)?$/.exec(line)
    if (!m) continue
    const [, name, value] = [m[0], m[1].toLowerCase(), m[2]]
    if (name === 'user-agent') { ours = (naming && ours) || value === '*'; naming = true; continue }
    naming = false
    if (name === 'sitemap') maps.push(value)
    else if (ours && value && (name === 'disallow' || name === 'allow')) rules.push({ allow: name === 'allow', size: value.length, fits: new RegExp(`^${value.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '__END__').replace(/\$/g, '\\$').replace('__END__', '$')}`) })
  }
  rules.sort((a, b) => b.size - a.size || Number(b.allow) - Number(a.allow))
  return { maps, allowed: (href) => { const u = new URL(href); return rules.find((r) => r.fits.test(u.pathname + u.search))?.allow ?? true } }
}
const VERSION = /^(v?\d+(\.(\d+|x))*([-.]?(alpha|beta|rc|dev)\.?\d*)?|latest|stable|current|next|dev|main|master|nightly|unreleased|canary)$/i
/** Websites keep a copy of the same pages for every old version. Takes the newest, or the one asked for. */
export function oneVersion(list, start) {
  const split = (h) => new URL(h).pathname.split('/').filter(Boolean), groups = new Map(), mine = split(start)
  for (const h of list) { const s = split(h), i = s.findIndex((x) => VERSION.test(x)); if (i < 0) continue; const place = s.slice(0, i).join('/'); if (!groups.has(place)) groups.set(place, new Set()); groups.get(place).add(s[i]) }
  const numbers = (v) => (v.match(/\d+/g) ?? []).map(Number), newer = (a, b) => { const x = numbers(a), y = numbers(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (y[i] ?? 0) - (x[i] ?? 0); return 0 }
  const keep = new Map(), left = new Set()
  for (const [place, set] of groups) {
    if (set.size < 2) continue
    const depth = place ? place.split('/').length : 0, asked = mine.slice(0, depth).join('/') === place && set.has(mine[depth]) ? mine[depth] : null
    const best = asked ?? ['latest', 'stable', 'current'].find((v) => set.has(v)) ?? [...set].filter((v) => /^v?\d/.test(v)).sort(newer)[0] ?? [...set][0]
    keep.set(place, best)
    for (const v of set) if (v !== best) left.add(v)
  }
  return { list: list.filter((h) => { const s = split(h), i = s.findIndex((x) => VERSION.test(x)); return i < 0 || (keep.get(s.slice(0, i).join('/')) ?? s[i]) === s[i] }), left: [...left] }
}
/** Some sitemaps list only the front page. A good one has most of what the first page links to. */
export function coversLinks(map, links) {
  const known = new Set(map.map(key)), all = [...new Set(links.map(key))]
  return map.length > 1 && all.filter((k) => !known.has(k)).length <= all.length * 0.3
}
async function get(url) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; website-to-pdf)' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) return null
    const bytes = Buffer.from(await r.arrayBuffer())
    return { url: r.url, text: (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes, { maxOutputLength: 100e6 }) : bytes).toString('utf8') }
  } catch { return null }
}
async function readSitemaps(start, robots) {
  const u = new URL(start), found = new Set(), seen = new Set(), queue = [...robots.maps]
  // The nearest one first: big sites often have one for the docs alone
  const parts = u.pathname.split('/').filter(Boolean)
  for (let i = parts.length; i >= 0; i--) for (const f of ['sitemap.xml', 'sitemap-index.xml', 'sitemap_index.xml']) queue.push(`${u.origin}/${[...parts.slice(0, i), f].join('/')}`)
  while (queue.length && seen.size < 60) {
    const next = queue.shift()
    if (seen.has(next)) continue
    seen.add(next)
    const file = await get(next)
    if (!file || !/<(urlset|sitemapindex)/.test(file.text)) continue
    const all = [...file.text.matchAll(/<loc>([^]*?)<\/loc>/g)].map((m) => xmlWords(m[1]))
    if (/<sitemapindex/.test(file.text)) queue.push(...all); else for (const a of all) if (URL.canParse(a)) found.add(tidy(a))
  }
  return [...found]
}

// ---------------------------------------------------------------- Chrome, over its own debugging protocol
function findChrome(given) {
  const apps = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'], out = given ? [given] : process.env.CHROME_PATH ? [process.env.CHROME_PATH] : []
  if (process.platform === 'darwin') for (const a of apps) out.push(`/Applications/${a}.app/Contents/MacOS/${a}`, `${homedir()}/Applications/${a}.app/Contents/MacOS/${a}`)
  else if (process.platform === 'win32') for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)) for (const f of ['Google/Chrome', 'Microsoft/Edge', 'BraveSoftware/Brave-Browser']) out.push(join(base, f, 'Application', f.includes('Edge') ? 'msedge.exe' : f.includes('Brave') ? 'brave.exe' : 'chrome.exe'))
  else for (const dir of ['/usr/bin', '/usr/local/bin', '/snap/bin', '/opt/google/chrome']) for (const f of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser', 'chrome']) out.push(join(dir, f))
  return out.find((f) => existsSync(f))
}
async function openChrome(file, dir) {
  const child = spawn(file, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--window-size=1280,1600', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const address = await new Promise((ok, no) => {
    let text = ''
    child.stderr.on('data', (d) => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) ok(m[0]) })
    child.on('error', no); child.on('exit', () => no(new Error('Chrome closed at once.')))
    setTimeout(() => no(new Error('Chrome didn’t start in 30 seconds.')), 30_000).unref()
  })
  const socket = new WebSocket(address), waiting = new Map(), listeners = new Set()
  await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = () => no(new Error('Chrome didn’t answer.')) })
  let last = 0
  const end = () => { for (const w of waiting.values()) w.no(new Error('Chrome closed.')); waiting.clear() }
  socket.onclose = end
  socket.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.no(new Error(m.error.message)); else w?.ok(m.result) } else for (const l of listeners) l(m) }
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++last; waiting.set(id, { ok, no }); socket.send(JSON.stringify({ id, method, params, sessionId })) })
  const close = async () => { const gone = new Promise((ok) => child.once('exit', ok)); send('Browser.close').catch(() => {}); await Promise.race([gone, new Promise((ok) => setTimeout(ok, 3000))]); child.kill('SIGKILL'); socket.close(); child.stderr.destroy(); child.unref() }
  const newTab = async () => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    // A tab that runs out of memory never answers. Chrome says so in another way
    let crashed
    const crash = new Promise((_, no) => { crashed = no })
    crash.catch(() => {})
    listeners.add((m) => { if (m.sessionId === sessionId && m.method === 'Inspector.targetCrashed') crashed(new Error('the page was too much for Chrome')) })
    const tell = (m, p) => Promise.race([send(m, p, sessionId), crash])
    await Promise.all([tell('Page.enable'), tell('Network.enable'), tell('Inspector.enable')])
    // Nothing on paper needs these, and they're most of the waiting
    await tell('Network.setBlockedURLs', { urls: ['*.woff2', '*.woff', '*.mp4', '*.webm', '*google-analytics.com*', '*googletagmanager.com*', '*posthog*', '*plausible.io*', '*segment.com*', '*intercom*', '*hotjar*', '*sentry*', '*algolia*'] }).catch(() => {})
    return {
      tell,
      async open(url, { limit = 30_000, whole = false } = {}) {
        let status = 200, frame = ''
        const loaded = new Promise((ok) => {
          const timer = setTimeout(done, limit)
          function done() { clearTimeout(timer); listeners.delete(hear); ok() }
          function hear(m) { if (m.sessionId !== sessionId) return; if (m.method === 'Network.responseReceived' && m.params.type === 'Document' && (!frame || m.params.frameId === frame)) status = m.params.response.status; if (m.method === (whole ? 'Page.loadEventFired' : 'Page.domContentEventFired')) done() }
          listeners.add(hear)
        })
        const r = await tell('Page.navigate', { url })
        frame = r.frameId
        if (r.errorText) throw new Error(r.errorText)
        await Promise.race([loaded, crash])
        if (status >= 400) throw new Error(`the website answered ${status}`)
      },
      async run(fn, ...args) {
        const r = await tell('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true })
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
        return r.result.value
      },
      close: () => send('Target.closeTarget', { targetId }).catch(() => {}),
    }
  }
  return { newTab, close }
}

// ---------------------------------------------------------------- run inside each page
/* These two functions run in the browser, so they can't use anything from outside themselves. */
async function takePage() {
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
  // Pages drawn by scripts: wait until the text stops growing
  let size = -1
  for (let i = 0; i < 24; i++) { const now = document.body.innerText.length; if (now === size && now > 200) break; size = now; await sleep(i ? 250 : 120) }
  for (const img of document.images) img.loading = 'eager'
  for (const d of document.querySelectorAll('details')) d.open = true
  const links = (sel) => [...document.querySelectorAll(sel)].map((a) => a.href).filter((h) => /^https?:/.test(h))
  const nav = links('aside a[href], nav a[href], [class*="sidebar" i] a[href], [role="navigation"] a[href]'), every = links('a[href]')
  const picks = ['.theme-doc-markdown', '.sl-markdown-content', '.md-content__inner', '.vp-doc', '.markdown-body', 'main article', 'article', '[role="main"]', 'main', '#content', '.content', 'body']
  const long = (e) => (e?.innerText ?? '').trim().length, whole = Math.max(1, long(document.querySelector('main') ?? document.body))
  const root = picks.map((p) => [...document.querySelectorAll(p)].sort((a, b) => long(b) - long(a))[0]).find((e) => e && long(e) > 40 && long(e) >= whole * 0.35) ?? document.body
  const copy = root.cloneNode(true), was = [...root.querySelectorAll('*')], now = [...copy.querySelectorAll('*')], drop = new Set(), tabs = []
  const colour = (c) => c && c !== 'rgba(0, 0, 0, 0)'
  // Light text on a dark block has to be turned dark, or it would vanish on paper
  const onPaper = (c) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c); if (!m) return c; const v = m.slice(1).map(Number), l = (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000; return l < 130 ? c : `rgb(${v.map((x) => Math.round((x * 105) / l)).join(', ')})` }
  now.forEach((e, i) => {
    const o = was[i], css = getComputedStyle(o), tag = o.localName, inPre = !!o.closest('pre'), inSvg = o.namespaceURI.includes('svg'), name = String(o.getAttribute('class') ?? '')
    if (['script', 'noscript', 'template', 'link', 'meta', 'iframe', 'button', 'input', 'select', 'textarea', 'dialog', 'video', 'audio', 'object', 'embed', 'canvas', 'nav', 'aside', 'footer'].includes(tag) || (tag === 'style' && !inSvg)) {
      // Notes and warnings are often an <aside>
      if (!(tag === 'aside' && !o.querySelector('nav') && (o.closest('article, main') || root !== document.body) && !/sidebar|toc/i.test(name))) { drop.add(e); return }
    }
    if (tag === 'header' && !o.querySelector('h1')) { drop.add(e); return }
    if (!inSvg && /(^|[\s_-])(headerlink|hash-link|anchor-link|sl-anchor-link|breadcrumbs?|pagination|page-?nav|table-of-contents|toc|edit-this-page|copy|copy-button|sr-only|visually-hidden|skip-link|feedback|linenos?|line-numbers?|gutter)([\s_-]|$)/i.test(name) && !o.querySelector('h1, p')) { drop.add(e); return }
    if (o.getAttribute('role') === 'tablist') { drop.add(e); return }
    if (o.getAttribute('role') === 'tabpanel') { const label = document.getElementById(o.getAttribute('aria-labelledby') ?? '')?.textContent.trim(); if (label) tabs.push([e, label]) }
    const row = !inSvg && !inPre && o.children.length > 2 && /flex|grid/.test(css.display) && o.querySelectorAll('img, svg').length >= o.children.length && o.textContent.trim().length < o.children.length * 24
    if (/^\s*[#¶§🔗]\s*$/u.test(o.textContent) && tag === 'a') { drop.add(e); return }
    if (css.display === 'none' && !o.closest('[role="tabpanel"], details, .tabbed-block, .tab-pane')) { drop.add(e); return }
    for (const { name: a } of [...e.attributes]) if (/^on/i.test(a) || (!inSvg && !['id', 'href', 'src', 'alt', 'colspan', 'rowspan', 'start', 'type', 'title', 'lang', 'dir'].includes(a)) || (inSvg && a === 'style')) e.removeAttribute(a)
    if (tag === 'details') e.setAttribute('open', '')
    if (tag === 'a') { if (/^https?:|^mailto:/.test(o.href)) e.setAttribute('href', o.href); else e.removeAttribute('href') }
    if (tag === 'img') {
      const src = o.currentSrc || o.src
      if (!src || (o.naturalWidth && o.naturalWidth < 3)) { drop.add(e); return }
      e.setAttribute('src', src)
      if (o.complete && o.clientWidth) e.setAttribute('style', `width:${o.clientWidth}px`)
    }
    if (inSvg) { if (tag === 'svg') { const b = o.getBoundingClientRect(); if (!b.width) { drop.add(e); return } e.setAttribute('width', b.width); e.setAttribute('height', b.height) } e.setAttribute('style', `fill:${css.fill};stroke:${css.stroke};stroke-width:${css.strokeWidth};color:${onPaper(css.color)}`) }
    else if (inPre && tag !== 'pre') { const s = []; if (/^(block|flex|grid|table-row)$/.test(css.display) && tag !== 'code') s.push('display:block;min-height:1.5em'); if (colour(css.color)) s.push(`color:${onPaper(css.color)}`); if (Number(css.fontWeight) >= 600) s.push('font-weight:600'); if (css.fontStyle === 'italic') s.push('font-style:italic'); e.setAttribute('style', s.join(';')) }
    else if (/admonition|callout|alert|note|warning|tip|aside/i.test(name) && /^(div|aside|section|details)$/.test(tag) && !o.querySelector('h1')) e.setAttribute('data-note', '')
    if (row) e.setAttribute('data-row', '')
  })
  for (const e of drop) e.remove()
  // Titles of tabs, so that examples that were behind one another can be told apart
  for (const [e, label] of tabs) { const t = document.createElement('p'), b = document.createElement('b'); b.textContent = label; t.append(b); e.prepend(t) }
  for (const e of copy.querySelectorAll('h1,h2,h3,h4,h5,h6')) if (!e.textContent.trim()) e.remove()
  const title = (root.querySelector('h1') ?? document.querySelector('main h1, article h1'))?.innerText.replace(/[#¶]\s*$/, '').trim() || document.title.split(/ [|–—·-] /)[0].trim() || location.pathname
  return { url: location.href.split('#')[0], canonical: document.querySelector('link[rel="canonical"]')?.href ?? '', site: document.querySelector('meta[property="og:site_name"]')?.content || document.title.split(/ [|–—·-] /).at(-1).trim(), title, html: copy.innerHTML, words: copy.textContent.trim().length, nav, links: every }
}
/** In the finished document: links between its pages lead inside the PDF. */
async function join_(places) {
  const plain = (h) => { try { const u = new URL(h); return u.origin + u.pathname.replace(/\/index\.html?$/, '/').replace(/\/$/, '').replace(/\.html?$/, '') } catch { return '' } }
  for (const s of document.querySelectorAll('section.page')) {
    for (const e of s.querySelectorAll('[id]')) if (!e.closest('svg')) e.id = `${s.id}-${e.id}`
    const first = s.querySelector('h1')
    if (first) for (const h of s.querySelectorAll('h1')) if (h !== first) { const n = document.createElement('h2'); n.append(...h.childNodes); n.id = h.id; h.replaceWith(n) }
  }
  let inside = 0
  for (const a of document.querySelectorAll('section.page a[href^="http"]')) {
    const at = places[plain(a.href)]
    if (at === undefined) continue
    let id = new URL(a.href).hash.slice(1)
    try { id = decodeURIComponent(id) } catch { /* not encoded properly: as it is */ }
    const goal = id && document.getElementById(`p${at}-${id}`)
    a.setAttribute('href', `#${goal ? goal.id : `p${at}`}`); inside++
  }
  await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => i.remove()))), new Promise((ok) => setTimeout(ok, 60_000))])
  for (const i of document.images) if (!i.complete || !i.naturalWidth) i.remove()
  return { inside, pictures: document.images.length }
}

// ---------------------------------------------------------------- the document
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const CSS = `
@page { margin: 18mm 17mm 20mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #1b1a26; font: 10.5pt/1.55 Inter, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; overflow-wrap: anywhere; }
h1, h2, h3, h4, h5, h6 { line-height: 1.25; break-after: avoid; margin: 1.6em 0 .5em; letter-spacing: -.01em; } h1 { font-size: 22pt; margin-top: 0; } h2 { font-size: 15pt; } h3 { font-size: 12.5pt; } h4, h5, h6 { font-size: 10.5pt; }
h1 a, h2 a, h3 a, h4 a { color: inherit; text-decoration: none; }
p, ul, ol, dl, table, pre, blockquote { margin: 0 0 .85em; } p, li { orphans: 3; widows: 3; } li > p { margin-bottom: .3em; } li { margin: .15em 0; }
a { color: #3b35c4; text-decoration: none; }
code, kbd, pre { font-family: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace; } code, kbd { font-size: .88em; background: #f1f0f7; padding: .1em .3em; border-radius: 3px; }
pre { font-size: 8.4pt; line-height: 1.5; background: #f7f6fb; border: 1px solid #e3e1ee; border-radius: 6px; padding: 9px 12px; white-space: pre-wrap; } pre code { font-size: inherit; background: none; padding: 0; }
table { width: 100%; border-collapse: collapse; font-size: 9pt; } th, td { border: 1px solid #dddae8; padding: 5px 8px; text-align: left; vertical-align: top; } th { background: #f4f3f9; } thead { display: table-header-group; } tr { break-inside: avoid; }
img, svg { max-width: 100%; } img { height: auto; max-height: 230mm; object-fit: contain; } figure { margin: 0 0 1em; } figure, img { break-inside: avoid; }
blockquote, [data-note] { border-left: 3px solid #a79ff0; background: #f8f7fd; padding: 8px 12px; margin: 0 0 1em; } [data-note] [data-note] { border: 0; padding: 0; margin: 0; background: none; } [data-note] > :last-child, blockquote > :last-child { margin-bottom: 0; }
[data-row] { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; margin: 0 0 1em; } [data-row] > * { margin: 0; }
summary { font-weight: 600; } hr { border: 0; border-top: 1px solid #dddae8; margin: 1.5em 0; }
section.page { break-before: page; } .from { font-size: 8pt; margin: 0 0 1.6em; } .from a { color: #716d88; }
.cover { height: 245mm; display: flex; flex-direction: column; justify-content: center; } .cover .name { font-size: 34pt; font-weight: 700; line-height: 1.1; letter-spacing: -.02em; } .cover p { color: #5c5873; margin: 14px 0 0; }
.contents { break-before: page; } .contents ol { list-style: none; padding: 0; columns: 2; column-gap: 10mm; font-size: 9.5pt; } .contents li { break-inside: avoid; margin: 0 0 4px; } .contents a { color: inherit; } .contents .part { font-weight: 700; margin-top: 10px; break-after: avoid; }
`
const count = (n) => n.toLocaleString('en-GB')
export function writeDocument(pages, { site, start, size, part: number = 0, from = 0, all = pages.length }) {
  // The heading in the contents: the first folder below the start, or the page's own folder when it's somewhere else
  const base = new URL(start).pathname.replace(/[^/]*$/, ''), words = (s) => s.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase())
  const part = (p) => { const path = new URL(p.url).pathname, below = path.startsWith(base), s = (below ? path.slice(base.length) : path).split('/').filter(Boolean); if (s.length < 2) return ''; return words((below ? s[0] : s.slice(0, -1).filter((x) => !VERSION.test(x)).at(-1)) ?? '') }
  let before = ''
  const contents = pages.map((p, i) => { const now = part(p), head = now && now !== before ? `<li class="part">${esc(now)}</li>` : ''; before = now; return `${head}<li><a href="#p${i}">${esc(p.title)}</a></li>` }).join('\n')
  const body = pages.map((p, i) => `<section class="page" id="p${i}">${/<h1[\s>]/i.test(p.html) ? '' : `<h1>${esc(p.title)}</h1>`}<p class="from"><a href="${esc(p.url)}">${esc(p.url)}</a></p>${p.html}</section>`).join('\n')
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src http: https: data:; style-src 'unsafe-inline'"><meta name="referrer" content="no-referrer"><title>${esc(site)}${number ? `, part ${number}` : ''}</title><style>@page { size: ${size}; }${CSS}</style></head><body>
<div class="cover"><div class="name">${esc(site)}</div><p>${number ? `Part ${number}: pages ${count(from + 1)} to ${count(from + pages.length)} of the ${count(all)}` : `${count(pages.length)} pages`} from ${esc(start)}<br>Saved on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
<div class="contents"><h1>Contents</h1><ol>${contents}</ol></div>
${body}</body></html>`
}

async function main() {
  let args
  try { args = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, under: { type: 'string' }, skip: { type: 'string', default: '' }, max: { type: 'string', default: '5000' }, paper: { type: 'string', default: 'A4' }, tabs: { type: 'string', default: '4' }, 'per-file': { type: 'string', default: '500' }, list: { type: 'boolean' }, small: { type: 'boolean' }, 'all-versions': { type: 'boolean' }, chrome: { type: 'string' }, help: { type: 'boolean', short: 'h' } } }) } catch (e) { stop(`${e.message}\n\n${HELP}`) }
  const o = args.values, began = Date.now()
  const timing = process.env.DEBUG ? (w) => say(`  ${((Date.now() - began) / 1000).toFixed(1)}s ${w}`) : () => {}
  if (o.help || !args.positionals.length) { say(HELP); return }
  const extra = args.positionals.slice(1)
  if (extra.length) stop(`“${extra[0]}” doesn’t belong here. ${new RegExp(`^  --${extra[0].replace(/\W/g, '')} `, 'm').test(HELP) ? `Did you mean --${extra[0]}, without a space?` : 'Give one address, and write options with two dashes, such as --list.'}`)
  if (!globalThis.WebSocket) stop(`This needs Node 22 or newer. You have ${process.version}.`)
  const given = args.positionals[0], full = /^https?:\/\//i.test(given) ? given : `https://${given}`
  if (!URL.canParse(full)) stop(`“${given}” isn’t a web address.`)
  const file = findChrome(o.chrome)
  if (!file) stop('Chrome wasn’t found. Install it, or say where it is with --chrome.')
  const most = Math.max(1, Math.min(20000, Number(o.max) || 5000)), perFile = Math.max(1, Number(o['per-file']) || 500), tabs = Math.max(1, Math.min(8, Number(o.tabs) || 4)), size = /^letter$/i.test(o.paper) ? 'Letter' : 'A4'
  const dir = mkdtempSync(join(tmpdir(), 'website-to-pdf-'))
  let chrome, failed = false
  process.once('SIGINT', () => { void (async () => { await chrome?.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit(130) })() })
  try {
    chrome = await openChrome(file, join(dir, 'profile'))
    timing('Chrome open')
    const first = await chrome.newTab()
    await first.open(full)
    const top = await first.run(takePage), start = tidy(top.url), origin = new URL(start).origin
    const under = o.under ? new URL(o.under, start).pathname : new URL(start).pathname.replace(/[^/]*$/, (f) => (f && !/\.\w+$/.test(f) ? `${f}` : ''))
    timing('first page')
    const skip = o.skip.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    const robots = readRobots((await get(`${origin}/robots.txt`))?.text ?? '')
    const seen = new Set(), list = []
    const wanted = (h) => { if (!URL.canParse(h)) return false; const u = new URL(h); return u.origin === origin && (u.pathname === under || u.pathname.startsWith(under.endsWith('/') ? under : `${under}/`) || key(h) === key(start)) && !FILES.test(u.pathname) && !/\/(_modules|_sources)\/|\/(genindex|py-modindex|search)(\.html)?\/?$|\/(print|toc)\.html$/.test(u.pathname) && !skip.some((s) => u.href.toLowerCase().includes(s)) && robots.allowed(h) }
    const add = (h) => { if (!wanted(h)) return; const k = key(h); if (seen.has(k)) return; seen.add(k); list.push(tidy(h)) }
    // The order of the website's own menu is the order to read in. The sitemap adds what the menu leaves out.
    add(start); top.nav.forEach(add)
    const map = await readSitemaps(start, robots)
    map.filter(wanted).sort().forEach(add)
    const old = new Set()
    if (!o['all-versions']) {
      const one = oneVersion(list, start), gone = list.length - one.list.length
      if (gone) { list.splice(0, list.length, ...one.list); say(`Leaving out ${gone.toLocaleString('en-GB')} pages of other versions (${one.left.slice(0, 8).join(', ')}${one.left.length > 8 ? '…' : ''}). Use --all-versions to take them.`) }
      one.left.forEach((v) => old.add(v))
    }
    timing('sitemaps')
    // Without a full sitemap, follow the links on each page
    const current = (h) => !new URL(h).pathname.split('/').some((x) => old.has(x)), follow = !coversLinks(map.filter(wanted), [...top.nav, ...top.links].filter((h) => wanted(h) && current(h)))
    say(`${top.site || origin}: ${list.length.toLocaleString('en-GB')} pages to take${follow ? ', and more by following links' : ''}`)
    if (o.list) { list.slice(0, most).forEach((l) => say(l)); return }
    if (list.length > most) say(`Taking the first ${most}. Use --max for more, or --under and --skip to choose.`)
    const got = [], wrong = []
    let next = 0, done = 0
    const show = () => { const line = `Reading page ${done} of ${Math.min(list.length, most)}`; if (process.stdout.isTTY) process.stdout.write(`\r${line}   `); else if (done % 25 === 0) say(line) }
    const work = async (tab) => {
      while (next < Math.min(list.length, most)) {
        const i = next++
        for (let turn = 1; ; turn++) {
          try {
            if (i) await tab.open(list[i])
            const p = i ? await tab.run(takePage) : top
            if (new URL(p.url).origin !== origin) throw new Error('it leads to another website')
            if (follow) [...p.nav, ...p.links].filter((h) => URL.canParse(h) && current(h)).forEach(add)
            if (p.words > 20) got[i] = p
            break
          } catch (e) { if (turn === 2) { wrong.push(`${list[i]}: ${e.message.split('\n')[0]}`); break } await new Promise((ok) => setTimeout(ok, 1500)) }
        }
        done++; show()
      }
    }
    if (follow) await work(first)
    const more = await Promise.all(Array.from({ length: tabs - 1 }, () => chrome.newTab()))
    await Promise.all([first, ...more].map(work))
    if (process.stdout.isTTY) say('')
    // Each part of a website has its own menu. Read in that order, and put the rest where the sitemap had it.
    const at = new Map(list.map((l, i) => [key(l), i])), order = [], placed = new Set()
    const place = (i) => { if (i === undefined || placed.has(i)) return; placed.add(i); order.push(i) }
    // A menu with only some of the pages is no order to read in. Then the links of the first page are, with each folder kept together
    const partial = follow && (got[0]?.nav ?? []).filter((h) => at.has(key(h))).length < list.length / 2
    if (partial) { place(0); for (const h of got[0]?.links ?? []) place(at.get(key(h))) }
    for (let i = 0; i < got.length; i++) { place(i); for (const h of got[i]?.nav ?? []) place(at.get(key(h))) }
    if (partial) { const folder = (i) => key(list[i]).split('/').slice(0, -1).join('/'), all = new Map(); for (const i of order) { const f = folder(i); all.set(f, [...(all.get(f) ?? []), i]) } order.splice(0, order.length, ...[...all.values()].flat()) }
    // Two addresses can lead to one page
    const same = new Map(), places = {}, pages = [], newest = o['all-versions'] || !follow ? null : new Set(oneVersion(list, start).list)
    for (const i of order) { const p = got[i]; if (!p || (newest && !newest.has(list[i]))) continue; const k = key(p.url); places[key(list[i])] = places[k] ?? pages.length; if (places[k] !== undefined && pages[places[k]]?.url === p.url) continue; if (same.has(p.html)) { places[key(list[i])] = places[k] = same.get(p.html); continue } same.set(p.html, pages.length); places[k] = pages.length; pages.push(p) }
    if (!pages.length) throw new Error('No page could be read.')
    const site = top.site || top.title, html = join(dir, 'all.html'), out = resolve(o.out ?? `${(new URL(start).hostname.replace(/^www\./, '') + under).replace(/[^\w.]+/g, '-').replace(/-+$/, '')}.pdf`)
    timing('pages')
    const foot = '<div style="width:100%;font:7.5pt sans-serif;color:#716d88;padding:0 17mm;display:flex;justify-content:space-between"><span class="title"></span><span class="pageNumber"></span></div>'
    const fresh = async () => { await chrome.close(); chrome = await openChrome(file, join(dir, `print-${++opened}`)) }
    const print = async (from, to, part) => {
      const some = pages.slice(from, to), here = Object.fromEntries(Object.entries(places).filter(([, i]) => i >= from && i < to).map(([k, i]) => [k, i - from]))
      writeFileSync(html, writeDocument(some, { site, start, size, part, from, all: pages.length }))
      const tab = await chrome.newTab()
      await tab.open(pathToFileURL(html).href, { limit: 180_000, whole: true })
      const { inside, pictures } = await tab.run(join_, here)
      timing('pictures')
      const { stream } = await tab.tell('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, generateDocumentOutline: true, generateTaggedPDF: !o.small, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: foot, transferMode: 'ReturnAsStream' })
      timing('printed')
      return { tab, stream, inside, pictures }
    }
    const todo = shareOut(pages.map((p) => p.html.length), perFile), names = []
    if (todo.length > 1) say(`${count(pages.length)} pages are too many for one PDF, so there will be ${todo.length}.`)
    let opened = 0, several = todo.length > 1
    // Reading leaves Chrome full. Printing starts with an empty one, and so does each file after it
    while (todo.length) {
      const [from, to] = todo.shift(), part = several ? names.length + 1 : 0, name = several ? numbered(out, part) : out
      say(several ? `Making ${basename(name)}: pages ${count(from + 1)} to ${count(to)} of ${count(pages.length)}…` : `Making one PDF from ${count(pages.length)} pages…`)
      await fresh()
      let made
      try { made = await print(from, to, part) } catch (e) {
        timing(e.message)
        if (to - from < 2) { wrong.push(`${pages[from].url}: ${e.message.split('\n')[0]}`); continue }
        const middle = Math.ceil((from + to) / 2)
        say('  Too much for Chrome to print at once. Trying two smaller files.')
        todo.unshift([from, middle], [middle, to]); several = true
        continue
      }
      const fd = openSync(name, 'w')
      let bytes = 0
      try { for (;;) { const r = await made.tab.tell('IO.read', { handle: made.stream, size: 4 << 20 }); const b = Buffer.from(r.data, r.base64Encoded ? 'base64' : 'utf8'); bytes += b.length; writeSync(fd, b); if (r.eof) break } } finally { closeSync(fd) }
      names.push(name)
      say(`Saved ${name} (${(bytes / 1e6).toFixed(1)} MB, ${count(to - from)} pages of the website, ${count(made.pictures)} pictures, ${count(made.inside)} links inside)`)
    }
    if (wrong.length) { say(`${wrong.length} ${wrong.length === 1 ? 'page' : 'pages'} couldn’t be read or printed:`); wrong.slice(0, 20).forEach((w) => say(`  ${w}`)) }
    if (!names.length) throw new Error('Chrome couldn’t print any of the pages.')
    say(`Done in ${Math.round((Date.now() - began) / 1000)} seconds.${names.length > 1 ? ` ${names.length} files, in reading order. To have one, merge them in that order.` : ''}`)
  } catch (e) { failed = true; process.stderr.write(`\nThis didn’t work: ${e.message}\n`) } finally { await chrome?.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }) }
  // Chrome's helpers can hold on for a while. Nothing is left to wait for
  process.exit(failed ? 1 : 0)
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main()
