import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// What every Promptuary app promises, and Dev's own: what people paste is never saved.
const settings = async (page: Page, section: string) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: section, exact: true }).click()
}

test('Settings and Help: every section passes axe in light and dark high contrast, at desktop and phone size', async ({ page }) => {
  await page.goto('/')
  for (const [theme, contrast] of [['light', false], ['dark', true]] as const) {
    await page.evaluate(([t, h]) => { localStorage.setItem('dev-theme', JSON.stringify(t)); localStorage.setItem('dev-contrast', JSON.stringify(h)) }, [theme, contrast])
    await page.reload()
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 800 })
      await page.getByRole('button', { name: 'Settings', exact: true }).click()
      for (const s of ['Appearance', 'Features', 'Storage', 'App', 'Versions', 'About']) {
        await page.getByRole('dialog').getByRole('button', { name: s, exact: true }).click()
        await expect(page.getByRole('heading', { name: s, exact: true })).toBeVisible()
        const r = await new AxeBuilder({ page }).include('[role=dialog]').analyze()
        expect(r.violations.map((v) => `${s} ${theme} ${width}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([])
      }
      await page.keyboard.press('Escape')
      await page.keyboard.press('?')
      await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible()
      await page.waitForTimeout(400)
      const r = await new AxeBuilder({ page }).include('[role=dialog]').analyze()
      expect(r.violations.map((v) => `Help ${theme} ${width}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([])
      await page.keyboard.press('Escape')
    }
  }
})

test('what’s pasted stays while moving between tools, and is never saved', async ({ page, context }) => {
  const SECRET = 'eyJhbGciOiJub25lIn0.eyJwdyI6Imh1bnRlcjItc2VjcmV0In0.'
  await page.goto('/')
  await page.locator('#paste').fill(SECRET)
  await page.getByRole('button', { name: 'Read the token' }).click()
  await page.locator('#jwt-key').fill('hunter2-key')
  await page.locator('.sidebar').getByRole('link', { name: 'JSON formatter' }).click()
  await page.getByRole('textbox', { name: 'Your JSON', exact: true }).fill('{"pw":"hunter2-json"}')
  await page.getByLabel('Filter tools').fill('jwt')
  await page.locator('.sidebar').getByRole('link', { name: 'JWT decoder' }).click()
  await expect(page.getByRole('textbox', { name: 'Your token', exact: true })).toHaveValue(SECRET)
  const kept = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href, history.state, (await indexedDB.databases()).map((d) => d.name)]))
  expect(kept).not.toMatch(/hunter2|eyJ/)
  expect(await context.cookies()).toEqual([])
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Your token', exact: true })).toHaveValue('')
})

test('a setting changed in one tab changes in the other', async ({ page, context }) => {
  await page.goto('/json-formatter')
  const other = await context.newPage()
  await other.goto('/json-formatter')
  await page.getByLabel('Indent').selectOption('4')
  await expect(other.getByLabel('Indent')).toHaveValue('4')
})

test('back up, delete with undo, and restore in an empty browser', async ({ page, browser }) => {
  await page.goto('/json-formatter')
  await page.getByLabel('Indent').selectOption('tab')
  await page.getByRole('button', { name: 'Add to favourites' }).click()
  await settings(page, 'Storage')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up' }).click()])
  expect(file.suggestedFilename()).toMatch(/^promptuary-dev-backup-\d{4}-\d\d-\d\d\.json$/)
  await page.getByRole('button', { name: 'Delete…' }).click()
  await page.getByRole('dialog', { name: /^Delete/ }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByLabel('Indent')).toHaveValue('2')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByLabel('Indent')).toHaveValue('tab')
  const clean = await browser.newContext()
  const fresh = await clean.newPage()
  await fresh.goto('/json-formatter')
  await settings(fresh, 'Storage')
  await fresh.getByLabel('Backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"promptuary-notes","version":1,"data":{}}') })
  await expect(fresh.getByText('This is a backup from another app. Choose one from Dev.')).toBeVisible()
  await fresh.getByLabel('Backup file').setInputFiles(await file.path())
  await fresh.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(fresh.getByText('Backup restored.')).toBeVisible()
  await expect(fresh.getByLabel('Indent')).toHaveValue('tab')
  await expect(fresh.getByRole('button', { name: 'Remove from favourites' })).toBeVisible()
  await clean.close()
})

test('find a tool with the keyboard', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Dev')
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('base64')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/encode-decode$/)
  await expect(page).toHaveTitle('Encode and decode · Dev')
})

test('new visitors follow their device and see no news', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.waitForTimeout(400)
  await expect(page.locator('.whats-new')).toHaveCount(0)
})

test('someone from an older version sees what’s new once', async ({ page }) => {
  await page.goto('/favicon.svg')
  await page.evaluate(() => localStorage.setItem('dev-last-version', '"0.0"'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /^What’s new in/ })).toBeVisible()
  await page.reload()
  await page.waitForTimeout(400)
  await expect(page.getByRole('heading', { name: /^What’s new in/ })).toHaveCount(0)
})

test('offline: tools never opened before still work, the regex worker too', async ({ page, context }) => {
  await page.goto('/')
  const files = await page.evaluate(async () => (await (await fetch('/sw.js')).text()).match(/TOOLS = \[(.*)\]/)![1].split(',').length)
  await expect.poll(() => page.evaluate(async () => { const name = (await caches.keys()).find((k) => k.startsWith('dev-')); return name ? (await (await caches.open(name)).keys()).length : 0 }), { timeout: 30_000 }).toBeGreaterThan(files)
  await context.setOffline(true)
  await page.goto('/regex-tester')
  await expect(page.getByText('2 matches')).toBeVisible()
  await page.goto('/convert-json-yaml-csv')
  await page.getByRole('button', { name: 'Try an example' }).click()
  await expect(page.locator('[aria-label="YAML, text"]')).toHaveValue(/name: Asha/)
})

for (const width of [320, 390, 700, 768, 1024, 1440]) {
  test(`the header fits at ${width}px and ends with Settings and Help`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/jwt-decoder')
    const found = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.app-header a, .app-header button')].map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, box: e.getBoundingClientRect() })).filter((i) => i.box.width > 0)
      const wrong: string[] = document.documentElement.scrollWidth > innerWidth ? ['the page scrolls sideways'] : []
      items.forEach((a, i) => {
        if (a.box.left < 0 || a.box.right > innerWidth + 0.5) wrong.push(`${a.name} is off screen`)
        for (const b of items.slice(i + 1)) if (a.box.right > b.box.left + 1 && b.box.right > a.box.left + 1) wrong.push(`${a.name} is over ${b.name}`)
      })
      return { wrong, last: items.slice(-2).map((i) => i.name) }
    })
    expect(found).toEqual({ wrong: [], last: ['Settings', 'Help'] })
  })
}
