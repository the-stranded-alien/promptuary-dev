import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const TOOLS = [...readFileSync('src/lib/tools.ts', 'utf8').matchAll(/\{ id: '([^']+)'/g)].map((m) => m[1])

const left = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const result = (page: Page, name: string) => page.locator(`[aria-label="${name}, text"]`)
const example = async (page: Page) => { const b = page.getByRole('button', { name: 'Try an example' }).first(); if (await b.count()) await b.click() }

// ---------------------------------------------------------------- every tool, every look
for (const id of ['', ...TOOLS, 'nothing-here']) {
  test(`${id || 'home'}: no accessibility problems, no errors, no other site, no sideways scrolling`, async ({ page }) => {
    const wrong: string[] = []
    page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) wrong.push(m.text().slice(0, 200)) })
    page.on('pageerror', (e) => wrong.push(e.message))
    page.on('request', (r) => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) wrong.push(r.url()) })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const [theme, contrast] of [['light', false], ['dark', false], ['light', true], ['dark', true]] as const) {
      await page.goto('/favicon.svg')
      await page.evaluate(([t, h]) => { localStorage.setItem('dev-theme', JSON.stringify(t)); localStorage.setItem('dev-contrast', JSON.stringify(h)) }, [theme, contrast] as const)
      await page.goto(`/${id}`)
      await expect(page.locator('h1')).toBeVisible()
      for (const full of [false, true]) {
        if (full) { await example(page); await page.waitForTimeout(250) }
        const r = await new AxeBuilder({ page }).analyze()
        expect(r.violations.map((v) => `${theme} ${contrast} ${full}: ${v.id} ${v.nodes[0]?.target} ${v.nodes[0]?.failureSummary}`)).toEqual([])
      }
    }
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `at ${width}px`).toBeLessThanOrEqual(0)
    }
    expect(wrong).toEqual([])
  })
}

// ---------------------------------------------------------------- what each tool is for
test('home suggests a tool and opens it with the text, set up for it', async ({ page }) => {
  await page.goto('/')
  await page.locator('#paste').fill('{"id": 12345678901234567890,}')
  await page.getByRole('button', { name: 'Find the mistake' }).click()
  await expect(page).toHaveURL(/json-formatter$/)
  await expect(left(page, 'Your JSON')).toHaveValue('{"id": 12345678901234567890,}')
  await page.goto('/')
  await page.locator('#paste').fill('a%20b%26c')
  await page.getByRole('button', { name: 'Decode it' }).click()
  await expect(result(page, 'Text')).toHaveValue('a b&c')
})

test('JSON: exact numbers, a mistake with its place, lenient reading, files, undo', async ({ page }) => {
  await page.goto('/json-formatter')
  const input = left(page, 'Your JSON')
  await input.fill('{"b":12345678901234567890,\n"a":1.0,}')
  await expect(page.getByText(/^Line 2, column \d+/)).toBeVisible()
  await page.getByRole('button', { name: 'Show me' }).click()
  expect(await input.evaluate((e: HTMLTextAreaElement) => e.selectionStart)).toBeGreaterThan(26)
  await page.getByLabel('Allow comments and trailing commas').check()
  await expect(result(page, 'Result')).toHaveText('{\n  "b": 12345678901234567890,\n  "a": 1.0\n}')
  await page.getByLabel('Sort names A to Z').check()
  await page.getByLabel('Indent').selectOption('0')
  await expect(result(page, 'Result')).toHaveText('{"a":1.0,"b":12345678901234567890}')
  await page.getByLabel('Your JSON: file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('[1]') })
  await expect(input).toHaveValue('[1]')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(input).toHaveValue(/12345678901234567890/)
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download' }).click()])
  expect(d.suggestedFilename()).toBe('formatted.json')
})

test('convert, swap, and carry on in another tool with the keyboard', async ({ page }) => {
  await page.goto('/convert-json-yaml-csv')
  await left(page, 'Your JSON').fill('[{"a":"no","n":1}]')
  await expect(result(page, 'YAML')).toHaveValue(/a: "no"/)
  await page.getByRole('button', { name: 'Swap', exact: true }).click()
  await expect(left(page, 'Your YAML')).toHaveValue(/a: "no"/)
  await expect(result(page, 'JSON')).toContainText('"no"')
  await page.getByRole('button', { name: 'Use in…' }).click()
  await expect(page.getByRole('menuitem').first()).toBeFocused()
  const menu = await new AxeBuilder({ page }).analyze()
  expect(menu.violations.map((v) => v.id)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Use in…' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page.getByRole('menuitem', { name: 'Compare texts' }).click()
  await expect(left(page, 'Before')).toHaveValue(/"no"/)
})

test('compare: changes, one column, ignore, patch', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/compare-text')
  await left(page, 'Before').fill('one\ntwo\nthree\n')
  await left(page, 'After').fill('one\nTWO\nthree\nfour\n')
  await expect(page.getByText('1 changed, 1 added')).toBeVisible()
  await page.getByLabel('Ignore capitals').check()
  await expect(page.getByText('1 added', { exact: true })).toBeVisible()
  await page.getByLabel('Ignore capitals').uncheck()
  await page.getByLabel('Show').selectOption('one')
  await expect(page.locator('.diff ins, .diff .is-added')).not.toHaveCount(0)
  await page.getByRole('button', { name: 'Copy as patch' }).click()
  await expect(page.getByText('Patch copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/-two\n\+TWO/)
})

test('regex: matches, groups, replace, and a pattern that never ends is stopped', async ({ page }) => {
  await page.goto('/regex-tester')
  await expect(page.getByText('2 matches')).toBeVisible()
  await page.getByLabel('Replace', { exact: true }).check()
  await expect(result(page, 'After replacing')).toHaveValue(/^Write to example\.com or test\.org\./)
  await page.locator('#re-pattern').fill('(')
  await expect(page.locator('#re-pattern')).toHaveAttribute('aria-invalid', 'true')
  await page.locator('#re-pattern').fill('^(a+)+$')
  await left(page, 'Your text').fill(`${'a'.repeat(40)}!`)
  await expect(page.getByText(/^Stopped after two seconds/)).toBeVisible({ timeout: 8000 })
  await page.locator('#re-pattern').fill('a{40}')
  await expect(page.getByText('1 match', { exact: true })).toBeVisible()
})

test('encode and decode', async ({ page }) => {
  await page.goto('/encode-decode')
  await left(page, 'Your text').fill('Café €')
  await expect(result(page, 'Base64')).toHaveValue(Buffer.from('Café €').toString('base64'))
  await page.getByRole('button', { name: 'Swap', exact: true }).click()
  await expect(result(page, 'Text')).toHaveValue('Café €')
})

test('JWT: contents, a real signature and a false one', async ({ page }) => {
  await page.goto('/jwt-decoder')
  await page.getByRole('button', { name: 'Try an example' }).click()
  await expect(page.getByText(/^The signature is real/)).toBeVisible()
  await expect(result(page, 'Payload')).toContainText('John Doe')
  await page.locator('#jwt-key').fill('wrong')
  await expect(page.getByText(/^The signature doesn’t fit/)).toBeVisible()
})

test('hashes of text and a file match Node’s', async ({ page }) => {
  await page.goto('/hash-generator')
  await left(page, 'Your text').fill('hello')
  const want = (a: string, b: Buffer | string) => createHash(a).update(b).digest('hex')
  await expect(page.getByText(want('sha256', 'hello'))).toBeVisible()
  await expect(page.getByText(want('md5', 'hello'))).toBeVisible()
  const data = Buffer.alloc(300_000, 7)
  await page.getByLabel('File to hash').setInputFiles({ name: 'big.bin', mimeType: 'application/octet-stream', buffer: data })
  await expect(page.getByText(want('sha512', data))).toBeVisible()
  await page.locator('#hash-want').fill(want('sha1', data).toUpperCase())
  await expect(page.getByText('The same: this is its SHA-1.')).toBeVisible()
})

test('UUIDs, timestamps, cron and colours', async ({ page }) => {
  await page.goto('/uuid-generator')
  await page.getByLabel('Kind').selectOption('7')
  await page.getByLabel('How many').fill('3')
  await expect(result(page, 'UUIDs')).toHaveValue(/^([\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}\n?){3}$/)
  await page.goto('/unix-timestamp')
  await page.locator('#time-in').fill('1766448000')
  await expect(page.getByText('2025-12-23T00:00:00.000Z').or(page.getByText('2025-12-23T00:00:00Z')).first()).toBeVisible()
  await page.goto('/cron-expression')
  await page.getByRole('button', { name: 'Every 15 minutes' }).click()
  await expect(page.locator('.runs li')).toHaveCount(10)
  await page.locator('#cron-in').fill('99 * * * *')
  await expect(page.getByText('Fix the expression to see when it runs.')).toBeVisible()
  await page.goto('/colour-converter')
  await page.locator('#colour-in').fill('teal')
  await expect(page.getByText('#008080').first()).toBeVisible()
})
