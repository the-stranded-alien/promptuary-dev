import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import jsqr from 'jsqr'
import { describe, expect, it } from 'vitest'
import { readCertificates } from '@/lib/certificate'
import { formatCode } from '@/lib/codeFormat'
import { gradientCss, shadowCss } from '@/lib/css'
import { readCurl, toFetch, toPython } from '@/lib/curl'
import { findStatus, STATUSES } from '@/lib/httpStatus'
import { makeIco } from '@/lib/icons'
import { readJson, toData, writeJson, fromData } from '@/lib/json'
import { matchesText, queryJson } from '@/lib/jsonPath'
import { makeKeys } from '@/lib/keys'
import { readTable, writeCsv, writeMarkdown } from '@/lib/markdownTable'
import { duration, inBase, letters, modeWarnings, octal, readMode, readNumber, readSize, stored } from '@/lib/numbers'
import { runHash } from '@/lib/passwordHash'
import { attempt, Problem } from '@/lib/problem'
import { qr, qrSvg, wifi } from '@/lib/qr'
import { lorem, records, writeRecords } from '@/lib/sample'
import { checkSchema } from '@/lib/schema'
import { below, passphrase, password, passwordBits, phraseBits, secret } from '@/lib/secrets'
import { formatSql, shrinkSql } from '@/lib/sql'
import { contains, facts, readNet, split, writeIp, about } from '@/lib/subnet'
import { cleanSvg } from '@/lib/svg'
import { svgAddress } from '@/lib/svgAddress'
import { change, count, type Case } from '@/lib/textTools'
import { toSchema, toStructs, toTypeScript } from '@/lib/types'
import { readUrl, withPairs } from '@/lib/url'
import { formatXml, xmlToJson } from '@/lib/xml'

const has = (cmd: string) => { try { execFileSync('which', [cmd]); return true } catch { return false } }
const data = (s: string) => toData(readJson(s).root)
const problem = (run: () => unknown) => { const r = attempt(run); return r.ok ? null : r.problem }

describe('text', () => {
  const o = { to: 'none' as Case, order: 'none' as const, trim: false, blank: false, repeats: false, number: false }
  it.each([['camel', 'parseHttpResponse2'], ['pascal', 'ParseHttpResponse2'], ['snake', 'parse_http_response2'], ['constant', 'PARSE_HTTP_RESPONSE2'], ['kebab', 'parse-http-response2'], ['dot', 'parse.http.response2']] as [Case, string][])('%s', (to, want) => { for (const from of ['parseHTTPResponse2', 'Parse http response2', 'parse_http-response2']) expect(change(from, { ...o, to })).toBe(want) })
  it('titles, sentences and slugs', () => {
    expect(change('it’s élan. WHY NOT? ok', { ...o, to: 'sentence' })).toBe('It’s élan. Why not? Ok')
    expect(change('don’t STOP me', { ...o, to: 'title' })).toBe('Don’t Stop Me')
    expect(change('Café & Crème: 100%!', { ...o, to: 'slug' })).toBe('cafe-creme-100')
  })
  it('tidies lines', () => {
    expect(change('b10\nb2\n\n b2 ', { ...o, trim: true, blank: true, repeats: true, order: 'az' })).toBe('b2\nb10')
    expect(change('a\nb', { ...o, number: true, order: 'reverse' })).toBe('1. b\n2. a')
  })
  it('counts what people see', () => { expect(count('👩‍👩‍👧 naïve don’t.\nTwo')).toMatchObject({ characters: 18, words: 3, lines: 2, sentences: 2 }); expect(count('')).toMatchObject({ characters: 0, words: 0, lines: 0 }) })
})
describe('secrets', () => {
  it('makes passwords with every kind, and no look-alikes when asked', () => {
    const o = { length: 12, upper: true, digits: true, signs: true, clear: true }
    for (let i = 0; i < 200; i++) { const p = password(o); expect(p).toHaveLength(12); expect(p).toMatch(/[a-z]/); expect(p).toMatch(/[A-Z]/); expect(p).toMatch(/\d/); expect(p).toMatch(/[^\w]|_/); expect(p).not.toMatch(/[Il1O0o|]/) }
    expect(passwordBits({ length: 10, upper: false, digits: true, signs: false, clear: false })).toBeCloseTo(51.7, 1)
    expect(passphrase({ words: 5, between: '-', capitals: true, number: true })).toMatch(/^([A-Z][a-z]+\d?-){4}[A-Z][a-z]+\d?$/)
    expect(phraseBits({ words: 6, between: ' ', capitals: false, number: false })).toBe(66)
    expect(secret(32, 'hex', 'sk_')).toMatch(/^sk_[\da-f]{64}$/); expect(secret(32, 'base64url')).toMatch(/^[\w-]{43}$/)
  })
  it('is fair', () => { const n = Array<number>(6).fill(0); for (let i = 0; i < 12000; i++) n[below(6)]++; for (const c of n) expect(Math.abs(c - 2000)).toBeLessThan(300) })
})
describe('SQL', () => {
  it('formats and shrinks', () => {
    expect(formatSql("select a,b from t where x='it''s' and y>1", 'postgresql')).toBe("SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 'it''s'\n  AND y > 1")
    expect(shrinkSql("select a, -- one\n  b /* two */\nfrom t\nwhere x = '  --keep  /* me */ '  ;")).toBe("select a, b from t where x = '  --keep  /* me */ ';")
    expect(shrinkSql('do $f$ begin  -- x\n end $f$')).toBe('do $f$ begin  -- x\n end $f$')
    expect(problem(() => formatSql("select 'a from t", 'sql'))?.line).toBe(1)
  })
})
describe('QR codes', () => {
  it.each(['https://dev.promptuary.in/?a=1&b=é', 'नमस्ते 👋', '0123456789', wifi({ name: 'Café; "5G"', password: 'a:b,c\\d', kind: 'WPA', hidden: true })])('another reader reads %s', (text) => {
    for (const level of ['L', 'H'] as const) {
      const m = qr(text, level), px = 4, n = (m.length + 8) * px, rgba = new Uint8ClampedArray(n * n * 4).fill(255)
      m.forEach((row, y) => row.forEach((on, x) => { if (on) for (let i = 0; i < px; i++) for (let j = 0; j < px; j++) rgba.fill(0, (((y + 4) * px + i) * n + (x + 4) * px + j) * 4, (((y + 4) * px + i) * n + (x + 4) * px + j) * 4 + 3) }))
      expect(jsqr(rgba, n, n)?.data).toBe(text)
    }
  })
  it('writes the same squares in SVG', () => {
    const m = qr('hello', 'M'), d = /fill="#000000" d="([^"]+)"/.exec(qrSvg(m))![1], got = m.map((r) => r.map(() => false))
    for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) for (let i = 0; i < Number(w); i++) got[Number(y) - 4][Number(x) - 4 + i] = true
    expect(got).toEqual(m)
  })
  it('says when it’s too long, and writes Wi-Fi', () => { expect(() => qr('x'.repeat(3000), 'H')).toThrow('too long'); expect(wifi({ name: 'a;b', password: 'x"y', kind: 'WPA', hidden: false })).toBe('WIFI:T:WPA;S:a\\;b;P:x\\"y;;') })
})
describe('XML', () => {
  it('formats, keeps mixed words, and shrinks', () => {
    const x = '<?xml version="1.0"?><a  b = "1"><c>x</c><d/><!-- n --><p>one <b>two</b> three</p><e></e></a>'
    expect(formatXml(x).text).toBe('<?xml version="1.0"?>\n<a b="1">\n  <c>x</c>\n  <d/>\n  <!-- n -->\n  <p>one <b>two</b> three</p>\n  <e></e>\n</a>')
    expect(formatXml(formatXml(x).text, { indent: '', comments: false }).text).toBe('<?xml version="1.0"?><a b="1"><c>x</c><d/><p>one <b>two</b> three</p><e></e></a>')
    expect(formatXml(x).tags).toBe(6)
  })
  it.each([['<a><b></a>', 'closes <b>'], ['<a>', 'never closed'], ['<a x=1/>', 'quotes'], ['<a>1 & 2</a>', '&amp;'], ['<a/><b/>', 'one outermost'], ['<a b="1" b="2"/>', 'twice'], ['hello', 'starts with a tag'], ['<a>1 < 2</a>', '&lt;'], ['<a', 'never closed']])('%s', (x, says) => { const p = problem(() => formatXml(x)); expect(p?.message).toContain(says); expect(p?.line).toBe(1); expect(new DOMParser().parseFromString(x, 'application/xml').querySelector('parsererror')).not.toBeNull() })
  it('becomes JSON', () => { expect(writeJson(xmlToJson('<r a="1&lt;2"><i>x</i><i k="v">y</i><e/><![CDATA[<z>]]></r>'), { indent: 0 })).toBe('{"r":{"@a":"1<2","i":["x",{"@k":"v","#text":"y"}],"e":"","#text":"<z>"}}') })
})
describe('types', () => {
  const people = '{"total":2,"rate":1.5,"people":[{"id":1,"name":"A","tags":["x"],"home":{"city":"P"}},{"id":2,"name":null,"work":{"city":"Q"}}],"odd-key":[1,"a"]}'
  it('TypeScript: optional, null, lists, and one type for the same shape', () => {
    expect(toTypeScript(data(people))).toBe('export interface Root {\n  total: number\n  rate: number\n  people: Person[]\n  "odd-key": (number | string)[]\n}\n\nexport interface Person {\n  id: number\n  name: string | null\n  tags?: string[]\n  home?: Home\n  work?: Home\n}\n\nexport interface Home {\n  city: string\n}\n'.replaceAll('Person', 'People'))
    expect(toTypeScript(data('[1,2]'), { root: 'Ids' })).toBe('export type Ids = number[]\n')
    expect(toTypeScript(data('[{"a":[]}]'), { style: 'type' })).toBe('export type RootList = Root[]\n\nexport type Root = {\n  a: unknown[]\n}\n')
  })
  it('Go, Rust and Python', () => {
    const go = toStructs(data(people), 'go'), rust = toStructs(data(people), 'rust')
    expect(go).toContain('\tRate float64 `json:"rate"`'); expect(go).toContain('\tHome *Home `json:"home,omitempty"`'); expect(go).toContain('\tID int64 `json:"id"`'); expect(go).toContain('\tOddKey []any')
    expect(rust).toContain('pub name: Option<String>,'); expect(rust).toContain('#[serde(rename = "odd-key")]\n    pub odd_key: Vec<serde_json::Value>,'); expect(toStructs(data('{"type":"x"}'), 'rust')).toContain('pub r#type: String')
    if (has('python3')) execFileSync('python3', ['-c', `${toStructs(data(people.replace('"rate"', '"class"')), 'python')}\nassert Root(total=1, class_=1.5, people=[], odd_key=[])`])
  })
  it('makes a schema that its own JSON fits', () => { const s = writeJson(fromData(toSchema(data(people)))); expect(checkSchema(people, s).faults).toEqual([]); expect(checkSchema(people.replace('"total":2', '"total":2.5'), s).faults).toEqual([{ where: 'total', what: 'is a number with decimals, but should be integer' }]) })
})
describe('JSONPath and JSON Schema', () => {
  it('finds values and keeps long numbers', () => {
    const j = '{"a":[{"id":12345678901234567890,"p":5},{"id":2,"p":15}],"x y":1}'
    expect(queryJson(j, '$.a[?@.p < 10].id')).toEqual([{ path: '$.a[0].id', text: '12345678901234567890' }])
    expect(queryJson(j, "$['x y']")[0].path).toBe("$['x y']")
    expect(matchesText(queryJson(j, '$..id'))).toBe('[\n  12345678901234567890,\n  2\n]')
    expect(() => queryJson(j, 'a')).toThrow('starts with $'); expect(() => queryJson(j, '$.a[')).toThrow('can’t be read')
  })
  it('says what’s wrong and where, once', () => {
    const schema = '{"type":"object","required":["name"],"additionalProperties":false,"properties":{"name":{"type":"string"},"age":{"type":"integer","minimum":0},"list":{"type":"array","items":{"$ref":"#/$defs/t"}}},"$defs":{"t":{"enum":["a","b"]}}}'
    expect(checkSchema('{"name":"x","age":3,"list":["a"]}', schema).faults).toEqual([])
    expect(checkSchema('{"age":-1,"list":["a","c"],"more":1}', schema).faults).toEqual(expect.arrayContaining([{ where: 'The whole JSON', what: 'needs “name”' }, { where: 'age', what: 'is -1, but the least is 0' }, { where: 'list[1]', what: 'is "c", but should be one of "a","b"' }, { where: 'more', what: 'isn’t allowed by the schema' }]))
    expect(checkSchema('{"age":-1,"list":["a","c"],"more":1}', schema).faults).toHaveLength(4)
    expect(() => checkSchema('{}', '{"$ref":"https://example.com/x.json"}')).toThrow('doesn’t fetch'); expect(() => checkSchema('{', '{}')).toThrow('The JSON, line 1')
  })
})
describe('addresses and cURL', () => {
  it('takes an address apart and puts it back', () => {
    const u = readUrl('https://me:p%40s@example.com:8443/a/b?q=a+b&x=%26&flag#top')
    expect(u).toMatchObject({ scheme: 'https', user: 'me', password: 'p@s', host: 'example.com', port: '8443', path: '/a/b', hash: 'top', pairs: [['q', 'a b'], ['x', '&'], ['flag', '']] })
    expect(withPairs(u.url, [['q', 'é & 1']])).toBe('https://me:p%40s@example.com:8443/a/b?q=%C3%A9%20%26%201#top')
    expect(readUrl('example.com/x')).toMatchObject({ added: true, port: '443' }); expect(() => readUrl('http://')).toThrow('complete'); expect(readUrl('localhost:3000/x')).toMatchObject({ host: 'localhost', port: '3000' })
  })
  const cmd = `curl -X POST 'https://api.example.com/v1/users?x=1' \\\n  -H "Authorization: Bearer abc" -H 'Content-Type: application/json' \\\n  --data-raw $'{"name":"it\\'s","ok":true,"none":null,"n":[1,2]}' --compressed -sSk | jq .`
  it('reads a command as a shell does', () => {
    const r = readCurl(cmd)
    expect(r).toMatchObject({ url: 'https://api.example.com/v1/users?x=1', method: 'POST', headers: [['Authorization', 'Bearer abc'], ['Content-Type', 'application/json']], body: `{"name":"it's","ok":true,"none":null,"n":[1,2]}` })
    expect(r.notes).toHaveLength(1)
    expect(readCurl('curl -G example.com -d a=1 -d b=2')).toMatchObject({ method: 'GET', url: 'http://example.com?a=1&b=2' })
    expect(readCurl('curl -u me:pw -XPUT -d@f.txt http://x')).toMatchObject({ method: 'PUT', headers: [['Authorization', 'Basic bWU6cHc='], ['Content-Type', 'application/x-www-form-urlencoded']] })
    expect(() => readCurl("curl 'http://x")).toThrow('never closed'); expect(() => readCurl('wget x')).toThrow('starts with'); expect(() => readCurl('curl -s')).toThrow('no address')
  })
  it('writes code that runs', async () => {
    const calls: [string, RequestInit][] = [], run = new Function('fetch', 'console', `return (async () => {${toFetch(readCurl(cmd))}})()`) as (f: unknown, c: unknown) => Promise<void>
    await run((u: string, o: RequestInit) => { calls.push([u, o]); return Promise.resolve({ ok: true, json: () => 1 }) }, { log() {} })
    expect(JSON.parse(calls[0][1].body as string)).toEqual({ name: "it's", ok: true, none: null, n: [1, 2] })
    if (has('python3')) for (const c of [cmd, "curl -F 'f=@a.txt' -F x=1 http://x", 'curl -X PURGE http://x -d é']) execFileSync('python3', ['-c', 'import ast,sys; ast.parse(sys.argv[1])', toPython(readCurl(c))])
    expect(toPython(readCurl(cmd))).toContain('"none": None')
  }, 30_000)
  it('knows HTTP answers', () => { expect(findStatus('404')[0].name).toBe('Not Found'); expect(findStatus('5xx').every((s) => s.code >= 500)).toBe(true); expect(findStatus('too many')[0].code).toBe(429); expect(new Set(STATUSES.map((s) => s.code)).size).toBe(STATUSES.length) })
})
describe('code', () => {
  const o = { tabWidth: 2, useTabs: false, semi: true, singleQuote: false, printWidth: 80 }
  it.each([['babel', "const a={b:1,c:'x'}", 'const a = { b: 1, c: "x" };\n'], ['babel-ts', 'type A={b:string}', 'type A = { b: string };\n'], ['css', 'a{color:red;b:c}', 'a {\n  color: red;\n  b: c;\n}\n'], ['html', '<ul><li>a</li><li>b</li></ul><script>let a=1</script>', '<ul>\n  <li>a</li>\n  <li>b</li>\n</ul>\n<script>\n  let a = 1;\n</script>\n']] as const)('%s', async (l, from, to) => { expect(await formatCode(from, l, o)).toBe(to) })
  it('shows where a mistake is', async () => { await expect(formatCode('a {\n  b: c;\n', 'css', o)).rejects.toBeInstanceOf(Problem); await expect(formatCode('let a = 1\nlet a = (', 'babel', o)).rejects.toMatchObject({ line: 2 }) })
})
describe('numbers', () => {
  it('reads any base, at any length', () => {
    expect(readNumber('0xFF', 10)).toBe(255n); expect(readNumber('0b1', 16)).toBe(0xb1n); expect(readNumber('-1111 0000', 2)).toBe(-240n); expect(readNumber('zz', 36)).toBe(1295n); expect(readNumber('12,345', 10)).toBe(12345n)
    expect(inBase(255n, 2, true)).toBe('1111 1111'); expect(inBase(1234567n, 10, true)).toBe('1,234,567'); expect(inBase(-255n, 16, true)).toBe('-FF')
    expect(stored(-1n, 8)).toEqual({ hex: '0xFF', signed: -1n, unsigned: 255n }); expect(stored(256n, 8)).toBeNull(); expect(() => readNumber('12', 2)).toThrow('base 2'); expect(() => readNumber('1.5', 10)).toThrow('whole')
  })
  it('sizes and times', () => { expect([readSize('1.5 GB'), readSize('1 KiB'), readSize('8 Mbit'), readSize('100 Mbps'), readSize('2048'), readSize('10 MB'), readSize('10 Mb')]).toEqual([1.5e9, 1024, 1e6, 12.5e6, 2048, 1e7, 1.25e6]); expect(() => readSize('3 cats')).toThrow('isn’t a size'); expect(duration(3725)).toBe('1 hour 2 minutes') })
  it('permissions, every one of them, there and back', () => {
    for (let m = 0; m < 0o10000; m++) { if (readMode(letters(m)) !== m || readMode(octal(m)) !== m) throw new Error(octal(m)) }
    expect([readMode('-rwxr-xr-x'), readMode('u=rwx,go=rx'), readMode('a=r')]).toEqual([0o755, 0o755, 0o444]); expect(() => readMode('789')).toThrow('0 to 7'); expect(modeWarnings(0o777)).toHaveLength(1); expect(modeWarnings(0o1777)).toHaveLength(0)
  })
})
describe('networks', () => {
  it('IPv4', () => {
    expect(facts(readNet('192.168.1.77/24'))).toMatchObject({ network: '192.168.1.0/24', mask: '255.255.255.0', wildcard: '0.0.0.255', from: '192.168.1.1', to: '192.168.1.254', broadcast: '192.168.1.255', total: 256n, usable: 254n })
    expect(readNet('10.0.0.1 255.255.240.0').prefix).toBe(20); expect(facts(readNet('10.0.0.0/31')).usable).toBe(2n); expect(facts(readNet('1.2.3.4')).usable).toBe(1n); expect(facts(readNet('0.0.0.0/0')).mask).toBe('0.0.0.0')
    expect(split(readNet('10.0.0.0/24'), 26).list).toEqual(['10.0.0.0/26', '10.0.0.64/26', '10.0.0.128/26', '10.0.0.192/26']); expect(contains(readNet('10.0.0.0/8'), readNet('10.9.9.9'))).toBe(true)
    for (const t of ['256.1.1.1', '1.2.3', '1.2.3.4/33', '10.0.0.1 255.0.255.0', '01.2.3.4']) expect(() => readNet(t), t).toThrow()
  })
  it('IPv6, short and long', () => { for (const [a, b] of [['2001:0db8:0:0:0:0:0:1', '2001:db8::1'], ['::', '::'], ['::1', '::1'], ['1:0:0:2:0:0:0:3', '1:0:0:2::3'], ['::ffff:1.2.3.4', '::ffff:102:304'], ['fe80::1%en0', 'fe80::1']]) expect(writeIp(readNet(a).address, 6)).toBe(b); expect(facts(readNet('2001:db8::/126')).usable).toBe(4n); expect(about(readNet('fd00::1'))).toContain('Private'); expect(() => readNet('1::2::3')).toThrow() })
})
describe('tables and samples', () => {
  it('Markdown both ways', () => {
    const md = writeMarkdown(readTable('name,note\nAsha,"a|b\nc"\n中文,x'))
    expect(md).toBe('| name | note      |\n| ---- | --------- |\n| Asha | a\\|b<br>c |\n| 中文 | x         |\n')
    expect(readTable(md).rows).toEqual([['name', 'note'], ['Asha', 'a|b\nc'], ['中文', 'x']]); expect(writeCsv(readTable(md))).toBe('name,note\nAsha,"a|b\nc"\n中文,x\n')
    expect(writeMarkdown(readTable('|a|b|\n|:-:|--:|\n|1|2|'))).toBe('|  a  |   b |\n| :-: | --: |\n|  1  |   2 |\n'); expect(readTable('[{"a":1},{"b":"x"}]').rows).toEqual([['a', 'b'], ['1', ''], ['', 'x']])
  })
  it('makes text and people', () => {
    expect(lorem('words', 12, true).split(' ')).toHaveLength(12); expect(lorem('paragraphs', 3, true)).toMatch(/^Lorem ipsum dolor sit amet[^\n]+\n\n[^\n]+\n\n[^\n]+$/)
    const r = records(['id', 'name', 'email', 'phone', 'active'], 50); for (const x of r) { expect(x.email).toMatch(/^[a-z]+\.[a-z]+\d+@example\.com$/); expect(x.phone).toMatch(/-555-01\d\d$/) }
    expect(new Set(r.map((x) => x.email)).size).toBe(50); expect(JSON.parse(writeRecords(r, 'json'))).toEqual(r); expect(writeRecords([{ a: "O'x", b: true, c: 2 }], 'sql')).toBe("INSERT INTO people (a, b, c) VALUES\n  ('O''x', TRUE, 2);\n")
  })
})
describe('certificates, keys and password hashes', () => {
  const pem = readFileSync('tests/unit/fixtures/chain.pem', 'utf8'), facts = Object.fromEntries(readFileSync('tests/unit/fixtures/chain.txt', 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
  it('reads what OpenSSL wrote', () => {
    const [leaf, root] = readCertificates(pem)
    expect(leaf).toMatchObject({ name: 'example.com', issuer: 'C=IN, O=Example Trust, CN=Example Root', serial: '01:a2:b3', key: 'ECDSA, P-256', signature: 'RSA with SHA-256', names: ['example.com', '*.example.com', '192.0.2.7', '2001:db8::1'], uses: ['Websites and servers'], authority: false, self: false, weak: null })
    expect([leaf.from, leaf.to]).toEqual([Date.parse(facts.notBefore), Date.parse(facts.notAfter)]); expect(root).toMatchObject({ authority: true, self: true, key: 'RSA, 2048 bits' }); expect(readCertificates(leaf.der)[0].name).toBe('example.com')
  })
  it('refuses the rest', () => { expect(() => readCertificates('-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----')).toThrow('private key'); expect(() => readCertificates('hello')).toThrow('isn’t a certificate'); expect(() => readCertificates(pem.slice(0, 300))).toThrow('END'); expect(() => readCertificates(`-----BEGIN CERTIFICATE-----\n${pem.split('\n').slice(1, 5).join('\n')}\n-----END CERTIFICATE-----`)).toThrow('cut short') })
  it.each(['ed25519', 'p256', 'rsa2048'] as const)('%s keys work in ssh-keygen and OpenSSL', async (kind) => {
    const k = await makeKeys(kind, 'me@laptop')
    expect(k.privatePem).toMatch(/^-----BEGIN PRIVATE KEY-----\n([\w+/=]{1,64}\n)+-----END PRIVATE KEY-----\n$/)
    if (!has('ssh-keygen')) return
    const f = join(mkdtempSync(join(tmpdir(), 'dev-')), 'id'); writeFileSync(f, k.sshPrivate, { mode: 0o600 }); writeFileSync(`${f}.pub`, k.sshPublic)
    expect(execFileSync('ssh-keygen', ['-y', '-P', '', '-f', f]).toString().split(' ').slice(0, 2)).toEqual(k.sshPublic.split(' ').slice(0, 2)); expect(execFileSync('ssh-keygen', ['-lf', `${f}.pub`]).toString()).toContain(k.fingerprint)
  }, 30_000)
  it('hashes passwords, and checks the published ones', () => {
    expect(runHash({ do: 'check', password: 'U*U', hash: '$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW' }).fits).toBe(true)
    // From the reference argon2 command: echo -n password | argon2 somesalt -id -t 2 -k 65536 -p 1
    expect(runHash({ do: 'check', password: 'password', hash: '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc' }).fits).toBe(true)
    for (const job of [{ do: 'bcrypt', cost: 4 }, { do: 'argon2id', memory: 256, rounds: 1, lanes: 1 }] as const) { const h = runHash({ ...job, password: 'pässword' } as Parameters<typeof runHash>[0]).text!; expect(runHash({ do: 'check', password: 'pässword', hash: h }).fits).toBe(true); expect(runHash({ do: 'check', password: 'other', hash: h }).fits).toBe(false) }
    expect(() => runHash({ do: 'check', password: 'x', hash: 'abc' })).toThrow('bcrypt')
  }, 20_000)
})
describe('pictures', () => {
  it('cleans an SVG, without scripts', () => { const s = cleanSvg('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><!-- x --><script>alert(1)</script><g><path d="M0.00000 0.12345 L 10 10"/></g></svg>'); expect(s).not.toMatch(/script|<!--|<g>/); expect(s).toContain('viewBox'); expect(svgAddress(s)).toMatch(/^data:image\/svg\+xml,%3Csvg/); expect(() => cleanSvg('<p/>')).toThrow('isn’t an SVG'); expect(() => cleanSvg('<svg><g></svg>')).toThrow() })
  it('writes an .ico', () => { const a = new Uint8Array([1, 2, 3]), i = makeIco([{ size: 16, png: a }, { size: 256, png: a }]), v = new DataView(i.buffer); expect([v.getUint16(2, true), v.getUint16(4, true), i[6], i[22], v.getUint32(14, true), v.getUint32(18, true), v.getUint32(34, true)]).toEqual([1, 2, 16, 0, 3, 38, 41]); expect(i).toHaveLength(44) })
  it('writes CSS', () => { expect(gradientCss({ kind: 'linear', angle: 90, smooth: true, stops: [{ colour: '#fff', at: 100 }, { colour: '#000', at: 0 }] })).toBe('linear-gradient(90deg in oklch, #000 0%, #fff 100%)'); expect(shadowCss({ x: 0, y: 4, blur: 12, spread: -2, colour: '#102030', strength: 25, inset: true })).toBe('inset 0 4px 12px -2px rgb(16 32 48 / 25%)') })
})
