import { describe, expect, it } from 'vitest'
// @ts-expect-error -- a plain JavaScript file, for people to download
import { coversLinks, oneVersion, readRobots, tidy } from '../../public/website-to-pdf.mjs'
import { imageKind } from '@/lib/imageKind'
import { attempt } from '@/lib/problem'
import { webAddress, websiteCommand } from '@/lib/website'

const at = (p: string) => `https://x.dev${p}`
describe('the website-to-PDF program', () => {
  it('follows robots.txt: the longest rule wins, and other robots’ rules don’t count', () => {
    const r = readRobots('User-agent: Other\nDisallow: /\n\nUser-agent: *\nDisallow: /docs/private\nAllow: /docs/private/open\nDisallow: /*.php$\nSitemap: https://x.dev/map.xml')
    expect(r.maps).toEqual(['https://x.dev/map.xml'])
    expect([r.allowed(at('/docs/')), r.allowed(at('/docs/private/a')), r.allowed(at('/docs/private/open/a')), r.allowed(at('/a.php'))]).toEqual([true, false, true, false])
  })
  it('keeps one version of the docs, the one asked for if there is one', () => {
    const all = ['/docs/2.0/a', '/docs/2.10/a', '/docs/latest/a', '/docs/guide'].map(at)
    expect(oneVersion(all, at('/docs/')).list).toEqual([at('/docs/latest/a'), at('/docs/guide')])
    expect(oneVersion(all.filter((h) => !h.includes('latest')), at('/docs/')).list).toContain(at('/docs/2.10/a'))
    expect(oneVersion(all, at('/docs/2.0/')).list).toContain(at('/docs/2.0/a'))
  })
  it('follows links when the sitemap lists too little', () => {
    const links = ['/a', '/b', '/c', '/d'].map(at)
    expect(coversLinks([at('/')], links)).toBe(false); expect(coversLinks([], links)).toBe(false); expect(coversLinks([at('/'), ...links], links)).toBe(true); expect(coversLinks([at('/'), at('/a')], links)).toBe(false)
  })
  it('sees one page behind different links', () => expect(tidy(at('/a#b'))).toBe(tidy(at('/a'))))
})
describe('its command', () => {
  const o = { address: 'https://x.dev/docs/', skip: '', most: 5000, old: false, small: false, whole: false, paper: 'A4' }
  it('has only what was changed', () => {
    expect(websiteCommand(o)).toBe('node website-to-pdf.mjs "https://x.dev/docs/"')
    expect(websiteCommand({ ...o, skip: ' blog, , news ', most: 20, old: true, small: true, whole: true, paper: 'Letter' })).toBe('node website-to-pdf.mjs "https://x.dev/docs/" --under / --skip "blog,news" --max 20 --all-versions --small --paper Letter')
  })
  it('can’t run anything else in a shell', () => { for (const bad of ['https://x.dev/$(rm)`a`"b\\c!', 'https://x.dev/?a="; rm']) { const read = attempt(() => webAddress(bad)); if (read.ok) expect(websiteCommand({ ...o, address: read.value }).slice('node website-to-pdf.mjs "'.length, -1)).not.toMatch(/["$`\\!]/) } })
  it('reads addresses', () => { expect(webAddress('pydantic.dev/docs/#a')).toBe('https://pydantic.dev/docs/'); for (const bad of ['hello', 'a b', 'ftp://x.dev', 'javascript:alert(1)']) expect(() => webAddress(bad)).toThrow() })
})
it('knows pictures by their first bytes', () => { const t = (s: string) => imageKind(new TextEncoder().encode(s)); expect(imageKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10]))).toBe('image/png'); expect(t('GIF89a')).toBe('image/gif'); expect(t('<?xml version="1.0"?><!-- a --><svg xmlns="x"/>')).toBe('image/svg+xml'); expect(t('<html><svg>')).toBeNull(); expect(t('hello')).toBeNull() })
