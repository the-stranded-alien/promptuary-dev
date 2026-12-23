import { createHash, createHmac, generateKeyPairSync, sign as nodeSign, constants } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { base64ToBytes, decode, encode, type Encoding } from '@/lib/encode'
import { ALGORITHMS, cleanHash, hash, hmac } from '@/lib/hash'
import { readToken, validity, verify } from '@/lib/jwt'
import { attempt } from '@/lib/problem'
import { inspect, v4, v7 } from '@/lib/uuid'

const bytes = (s: string) => new TextEncoder().encode(s)
const say = async (run: () => unknown) => { try { await run(); return null } catch (e) { return (e as Error).message } }

describe('encoding', () => {
  const text = 'Zürich 😀 <a href="x">&amp;\'\\ 100% + 1\n\ttab'
  it.each(['base64', 'base64url', 'url', 'html', 'hex', 'unicode'] as Encoding[])('%s there and back', (e) => expect(decode(encode(text, e), e).text).toBe(text))
  it('Base64 agrees with Node', () => {
    expect(encode(text, 'base64')).toBe(Buffer.from(text).toString('base64'))
    expect(encode(text, 'base64url')).toBe(Buffer.from(text).toString('base64url'))
    expect(encode('x'.repeat(100_000), 'base64')).toBe(Buffer.from('x'.repeat(100_000)).toString('base64'))
  })
  it('reads Base64 with line breaks, without =, and as a data: address', () => {
    expect(decode('aGVs\nbG8', 'base64').text).toBe('hello')
    expect(decode('data:text/plain;base64,aGk=', 'base64').text).toBe('hi')
  })
  it('shows a file as bytes instead of broken text', () => expect(decode('iVBORw0KGgo=', 'base64')).toMatchObject({ text: '89 50 4e 47 0d 0a 1a 0a', note: expect.stringMatching(/file/) }))
  it('explains what’s wrong', () => {
    expect(attempt(() => base64ToBytes('ab*d'))).toMatchObject({ problem: { message: expect.stringMatching(/\*/), column: 3 } })
    expect(attempt(() => decode('abcde', 'base64')).ok).toBe(false)
    expect(attempt(() => decode('100%', 'url'))).toMatchObject({ problem: { column: 4 } })
    expect(attempt(() => decode('%ff', 'url')).ok).toBe(false)
    expect(attempt(() => encode('\ud83d', 'url')).ok).toBe(false)
    expect(attempt(() => decode('abc', 'hex')).ok).toBe(false)
  })
  it('+ in addresses is a space only when asked', () => {
    expect(decode('a+b', 'url').text).toBe('a b')
    expect(decode('a+b', 'url', { plus: false }).text).toBe('a+b')
  })
  it('knows HTML’s names, and runs nothing', () => expect(decode('&eacute;&#8364;&nbsp;&zzz;&lt;img src=x onerror=alert(1)&gt;', 'html').text).toBe('é€\u00a0&zzz;<img src=x onerror=alert(1)>'))
  it('reads escapes', () => expect(decode('\\u{1F600}\\x41\\n\\\\u0041', 'unicode').text).toBe('😀A\n\\u0041'))
})

describe('hashes agree with Node', () => {
  it.each(ALGORITHMS)('%s', async (a) => {
    for (const s of ['', 'abc', 'é'.repeat(100), 'x'.repeat(64)]) {
      expect(await hash(bytes(s), a)).toBe(createHash(a.replace('-', '').toLowerCase()).update(s).digest('hex'))
      if (a !== 'MD5') expect(await hmac(bytes(s), 'key', a)).toBe(createHmac(a.replace('-', '').toLowerCase(), 'key').update(s).digest('hex'))
    }
  })
  it('finds the checksum in a pasted line', () => {
    const h = 'A'.repeat(64)
    expect(cleanHash(`SHA256 (file.zip) = ${h}`)).toBe(h.toLowerCase())
    expect(cleanHash(`${h}  file.zip`)).toBe(h.toLowerCase())
  })
})

const b64 = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
const make = (alg: string, sign: (d: string) => Buffer, claims: object = { sub: '1' }, kid?: string) => { const d = `${b64({ alg, typ: 'JWT', kid })}.${b64(claims)}`; return `${d}.${sign(d).toString('base64url')}` }

describe('tokens', () => {
  it('the well-known example', async () => {
    const t = readToken('Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')
    expect(t.claims.get('name')).toBe('John Doe')
    expect(await verify(t, 'your-256-bit-secret')).toBe(true)
    expect(await verify(t, 'wrong')).toBe(false)
  })
  it('RS, PS, ES and EdDSA, with PEM, JWK and key sets', async () => {
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }), ec = generateKeyPairSync('ec', { namedCurve: 'P-256' }), p521 = generateKeyPairSync('ec', { namedCurve: 'P-521' }), ed = generateKeyPairSync('ed25519')
    const cases = [
      { alg: 'RS256', pub: rsa.publicKey, sign: (d: string) => nodeSign('sha256', bytes(d), rsa.privateKey) },
      { alg: 'PS384', pub: rsa.publicKey, sign: (d: string) => nodeSign('sha384', bytes(d), { key: rsa.privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 48 }) },
      { alg: 'ES256', pub: ec.publicKey, sign: (d: string) => nodeSign('sha256', bytes(d), { key: ec.privateKey, dsaEncoding: 'ieee-p1363' }) },
      { alg: 'ES512', pub: p521.publicKey, sign: (d: string) => nodeSign('sha512', bytes(d), { key: p521.privateKey, dsaEncoding: 'ieee-p1363' }) },
      { alg: 'EdDSA', pub: ed.publicKey, sign: (d: string) => nodeSign(null, bytes(d), ed.privateKey) },
    ]
    for (const { alg, pub, sign } of cases) {
      const t = readToken(make(alg, sign, { sub: '1' }, 'k2')), jwk = pub.export({ format: 'jwk' })
      const pem = String(pub.export({ type: 'spki', format: 'pem' }))
      expect([alg, await verify(t, pem)]).toEqual([alg, true])
      expect([alg, await verify(t, JSON.stringify(jwk))]).toEqual([alg, true])
      expect([alg, await verify(t, JSON.stringify({ keys: [{ kid: 'k1' }, { ...jwk, kid: 'k2' }] }))]).toEqual([alg, true])
      const forged = readToken(make(alg, sign, { sub: '1' }, 'k2')); forged.signed = forged.signed.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))
      expect([alg, await verify(forged, pem)]).toEqual([alg, false])
    }
    const t = readToken(make(cases[0].alg, cases[0].sign))
    expect(await say(() => verify(t, String(rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }))))).toMatch(/private key/)
    expect(await say(() => verify(t, String(ec.publicKey.export({ type: 'spki', format: 'pem' }))))).toMatch(/doesn’t work with RS256/)
    expect(await say(() => verify(t, '{"keys":[{"kid":"a"},{"kid":"b"}]}'))).toMatch(/several keys/)
    expect(await say(() => verify(t, 'rubbish***'))).toMatch(/doesn’t work with RS256/)
  })
  it('a token with no signature is never valid', async () => {
    const t = readToken(`${b64({ alg: 'none' })}.${b64({ a: 1 })}.`)
    expect(await say(() => verify(t, 'x'))).toMatch(/isn’t signed/)
  })
  it('keeps long numbers in claims', () => expect(readToken(`${b64({ alg: 'none' })}.${b64('{"id":12345678901234567890}')}.`).payload).toContain('12345678901234567890'))
  it('explains encrypted and broken tokens', async () => {
    expect(await say(() => readToken('a.b.c.d.e'))).toMatch(/encrypted/)
    expect(await say(() => readToken('abc'))).toMatch(/three parts/)
    expect(await say(() => readToken('ey.ey.x'))).toMatch(/header/)
  })
  it('reads the dates', () => {
    const c = (o: object) => new Map(Object.entries(o))
    expect(validity(c({ exp: 100 }), 99_999).state).toBe('valid')
    expect(validity(c({ exp: 100 }), 100_000).state).toBe('expired')
    expect(validity(c({ nbf: 100 }), 99_999).state).toBe('early')
    expect(validity(c({}), 5).state).toBe('forever')
  })
})

describe('UUIDs', () => {
  it('v4 and v7 have the right shape', () => {
    expect(v4()).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
    expect(v7()).toMatch(/^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
  })
  it('thousands of v7 made at once are different and in order', () => {
    const now = Date.now(), all = Array.from({ length: 10_000 }, () => v7(now))
    expect(new Set(all).size).toBe(all.length)
    expect([...all].sort()).toEqual(all)
  })
  it('finds the time (examples from RFC 9562)', () => {
    const at = Date.parse('2022-02-22T19:22:22Z')
    expect(inspect('017F22E2-79B0-7CC3-98C4-DC0C0C07398F')).toMatchObject({ version: 'Version 7', time: at })
    expect(inspect('C232AB00-9414-11EC-B3C8-9F6BDECED846')).toMatchObject({ version: 'Version 1', time: at })
    expect(inspect('1EC9414C-232A-6B00-B3C8-9F6BDECED846')).toMatchObject({ version: 'Version 6', time: at })
  })
  it('nil, wrong length and wrong letters', () => {
    expect(inspect('{00000000-0000-0000-0000-000000000000}').version).toBe('Nil')
    expect(attempt(() => inspect('abc'))).toMatchObject({ problem: { message: expect.stringMatching(/has 3/) } })
    expect(attempt(() => inspect('zz'))).toMatchObject({ ok: false })
  })
})
