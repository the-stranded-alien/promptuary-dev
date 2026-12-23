/** Reads a cURL command as a shell would, and writes the same request in other languages. */
import { bytesToBase64 } from './encode'
import { attempt, Problem } from './problem'

export interface Request { url: string; method: string; headers: [string, string][]; body: string | null; form: [string, string][]; notes: string[] }

export function shellWords(text: string): string[] {
  const s = text.replace(/\\\r?\n/g, ' ').replace(/ \^\r?\n/g, ' ').replace(/`\r?\n/g, ' '), out: string[] = []
  let word: string | null = null
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (/\s/.test(c)) { if (word !== null) { out.push(word); word = null } continue }
    word ??= ''
    if (c === "'" || (c === '$' && s[i + 1] === "'")) {
      const ansi = c === '$', start = i
      if (ansi) i++
      for (i++; s[i] !== "'"; i++) {
        if (i >= s.length) throw new Problem('A \' is missing: this quote is never closed.', text, Math.min(start, text.length))
        if (ansi && s[i] === '\\') {
          const e = s[++i], hex = /^(?:x([\da-f]{1,2})|u([\da-f]{1,4}))/i.exec(s.slice(i, i + 5))
          if (hex) { word += String.fromCharCode(parseInt(hex[1] ?? hex[2], 16)); i += hex[0].length - 1 } else word += { n: '\n', t: '\t', r: '\r', '0': '\0' }[e] ?? e
        } else word += s[i]
      }
    } else if (c === '"') {
      const start = i
      for (i++; s[i] !== '"'; i++) {
        if (i >= s.length) throw new Problem('A " is missing: this quote is never closed.', text, Math.min(start, text.length))
        if (s[i] === '\\' && '"\\$`'.includes(s[i + 1])) i++
        word += s[i]
      }
    } else if (c === '\\') word += s[++i] ?? ''
    else if (c === '|' || c === ';' || c === '>' || (c === '&' && (s[i + 1] === '&' || /\s|$/.test(s[i + 1] ?? '')))) { if (word) out.push(word); return out } else word += c
  }
  if (word !== null) out.push(word)
  return out
}

const TAKES = 'X request H header d data data-raw data-binary data-ascii data-urlencode json F form form-string u user A user-agent e referer b cookie url o output m max-time connect-timeout x proxy c cookie-jar T upload-file w write-out retry cacert cert key E r range resolve limit-rate D dump-header K config oauth2-bearer'.split(' ')
const QUIET = 's silent S show-error v verbose L location i include compressed f fail fail-with-body N no-buffer # progress-bar o output c cookie-jar w write-out D dump-header http1.1 http2 g globoff'.split(' ')

export function readCurl(text: string): Request {
  const w = shellWords(text)
  while (/^(\$|sudo|time|\w+=.*)$/.test(w[0] ?? '')) w.shift()
  if (!/^(.*[/\\])?curl(\.exe)?$/i.test(w[0] ?? '')) throw new Problem('A cURL command starts with “curl”.')
  const r: Request = { url: '', method: '', headers: [], body: null, form: [], notes: [] }
  const data: string[] = [], has = (n: string) => r.headers.some(([k]) => k.toLowerCase() === n), head = (k: string, v: string) => { if (!has(k.toLowerCase())) r.headers.push([k, v]) }
  let get = false, only = false, json = false, user = ''
  const later: [string, string][] = []
  const file = (v: string) => { if (v.startsWith('@')) r.notes.push(`The body comes from the file ${v.slice(1)}. Read it in your code and put it there.`); return v }
  const run = (name: string, v: string) => {
    switch (name) {
      case 'X': case 'request': r.method = v.toUpperCase(); break
      case 'H': case 'header': { const at = v.indexOf(':'); if (at > 0 && v.slice(at + 1).trim()) r.headers.push([v.slice(0, at).trim(), v.slice(at + 1).trim()]); break }
      case 'json': json = true; data.push(file(v)); break
      case 'd': case 'data': case 'data-ascii': data.push(v.startsWith('@') ? file(v) : v.replace(/[\r\n]/g, (c) => (v.trimStart().startsWith('{') || v.trimStart().startsWith('[') ? c : ''))); break
      case 'data-binary': data.push(file(v)); break
      case 'data-raw': data.push(v); break
      case 'data-urlencode': { const at = v.indexOf('='); data.push(at < 0 ? encodeURIComponent(v) : at === 0 ? encodeURIComponent(v.slice(1)) : `${v.slice(0, at)}=${encodeURIComponent(v.slice(at + 1))}`); break }
      case 'F': case 'form': case 'form-string': { const at = v.indexOf('='); r.form.push([v.slice(0, at), v.slice(at + 1)]); if (name !== 'form-string' && v[at + 1] === '@') r.notes.push(`“${v.slice(0, at)}” sends the file ${v.slice(at + 2)}. Open it in your code.`); break }
      case 'u': case 'user': user = v; break
      case 'oauth2-bearer': later.push(['Authorization', `Bearer ${v}`]); break
      case 'A': case 'user-agent': later.push(['User-Agent', v]); break
      case 'e': case 'referer': later.push(['Referer', v]); break
      case 'b': case 'cookie': if (v.includes('=')) later.push(['Cookie', v]); else r.notes.push(`Cookies come from the file ${v}. They aren’t in the code.`); break
      case 'url': r.url ||= v; break
      case 'G': case 'get': get = true; break
      case 'I': case 'head': only = true; break
      case 'k': case 'insecure': r.notes.push('The command skips the certificate check (-k). The code doesn’t: skipping it isn’t safe.'); break
      default: if (!QUIET.includes(name)) r.notes.push(`${name.length > 1 ? '--' : '-'}${name} isn’t in the code.`)
    }
  }
  for (let i = 1; i < w.length; i++) {
    const a = w[i]
    if (a.startsWith('--') && a.length > 2) { const at = a.indexOf('='), n = a.slice(2, at < 0 ? undefined : at); run(n, TAKES.includes(n) ? (at < 0 ? w[++i] ?? '' : a.slice(at + 1)) : '') } else if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) if (TAKES.includes(a[j])) { run(a[j], a.slice(j + 1) || (w[++i] ?? '')); break } else run(a[j], '')
    } else if (!r.url) r.url = a
  }
  if (!r.url) throw new Problem('There’s no address in this command.')
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(r.url)) r.url = `http://${r.url}`
  for (const [k, v] of later) head(k, v)
  if (user) head('Authorization', `Basic ${bytesToBase64(new TextEncoder().encode(user.includes(':') ? user : `${user}:`))}`)
  if (json) { head('Content-Type', 'application/json'); head('Accept', 'application/json') }
  const joined = json ? data.join('') : data.join('&')
  if (data.length && get) r.url += (r.url.includes('?') ? '&' : '?') + joined
  else if (data.length) { r.body = joined; head('Content-Type', 'application/x-www-form-urlencoded') }
  if (r.form.length) r.headers = r.headers.filter(([k]) => k.toLowerCase() !== 'content-type')
  r.method ||= only ? 'HEAD' : r.body !== null || r.form.length ? 'POST' : 'GET'
  return r
}

const js = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`
// JSON's escapes mean the same in Python
const py = (s: string) => JSON.stringify(s)
const jsonBody = (r: Request) => (r.headers.some(([k, v]) => /^content-type$/i.test(k) && /json/i.test(v)) && r.body !== null ? attempt(() => JSON.parse(r.body!) as unknown) : null)
// A number JSON.parse would change must stay as text
const exact = (r: Request) => { const j = jsonBody(r); return j?.ok && !/\d{16}|\d\.\d*0\b|\d[eE]/.test(r.body!) ? j.value : undefined }
const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : js(k))

function jsValue(v: unknown, pad: string): string {
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => `${pad}  ${jsValue(x, `${pad}  `)}`).join(',\n')},\n${pad}]` : '[]'
  if (v && typeof v === 'object') { const e = Object.entries(v); return e.length ? `{\n${e.map(([k, x]) => `${pad}  ${key(k)}: ${jsValue(x, `${pad}  `)}`).join(',\n')},\n${pad}}` : '{}' }
  return typeof v === 'string' ? js(v) : String(v)
}
function pyValue(v: unknown, pad: string): string {
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => `${pad}    ${pyValue(x, `${pad}    `)}`).join(',\n')},\n${pad}]` : '[]'
  if (v && typeof v === 'object') { const e = Object.entries(v); return e.length ? `{\n${e.map(([k, x]) => `${pad}    ${py(k)}: ${pyValue(x, `${pad}    `)}`).join(',\n')},\n${pad}}` : '{}' }
  return v === null ? 'None' : v === true ? 'True' : v === false ? 'False' : typeof v === 'string' ? py(v) : String(v)
}

export function toFetch(r: Request): string {
  const o: string[] = [], data = exact(r)
  if (r.method !== 'GET') o.push(`  method: ${js(r.method)},`)
  if (r.headers.length) o.push(`  headers: {\n${r.headers.map(([k, v]) => `    ${key(k)}: ${js(v)},`).join('\n')}\n  },`)
  if (r.form.length) o.push('  body: form,')
  else if (r.body !== null) o.push(`  body: ${data !== undefined ? `JSON.stringify(${jsValue(data, '  ')})` : js(r.body)},`)
  const form = r.form.length ? `const form = new FormData()\n${r.form.map(([k, v]) => `form.append(${js(k)}, ${v.startsWith('@') ? `file /* ${v.slice(1).replace(/\*\//g, '')} */` : js(v)})`).join('\n')}\n\n` : ''
  return `${form}const response = await fetch(${js(r.url)}${o.length ? `, {\n${o.join('\n')}\n}` : ''})\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`)\nconst result = await response.${r.method === 'HEAD' ? 'text' : 'json'}()\nconsole.log(result)\n`
}
export function toPython(r: Request): string {
  const args: string[] = [py(r.url)], data = exact(r)
  const known = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(r.method)
  const headers = data !== undefined ? r.headers.filter(([k, v]) => !(/^content-type$/i.test(k) && v === 'application/json')) : r.headers
  if (headers.length) args.push(`headers={\n${headers.map(([k, v]) => `        ${py(k)}: ${py(v)},`).join('\n')}\n    }`)
  if (r.form.length) args.push(`files={\n${r.form.map(([k, v]) => `        ${py(k)}: ${v.startsWith('@') ? `open(${py(v.slice(1).split(';')[0])}, "rb")` : `(None, ${py(v)})`},`).join('\n')}\n    }`)
  else if (r.body !== null) args.push(data !== undefined ? `json=${pyValue(data, '    ')}` : `data=${py(r.body)}${/[^\x20-\x7e\n\t]/.test(r.body) ? '.encode()' : ''}`)
  return `import requests\n\nresponse = requests.${known ? r.method.toLowerCase() : 'request'}(\n${[...(known ? [] : [py(r.method)]), ...args, 'timeout=30'].map((a) => `    ${a},`).join('\n')}\n)\nresponse.raise_for_status()\nprint(response.${r.method === 'HEAD' ? 'headers' : 'text'})\n`
}
