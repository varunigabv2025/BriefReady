import { expect, test } from '@playwright/test'
import { create } from '../src/core/engine'
import type { Doc } from '../src/core/contracts'

test.use({
  launchOptions: { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--no-proxy-server', '--enable-unsafe-swiftshader'] },
  viewport: { width: 390, height: 844 },
  reducedMotion: 'reduce',
})
const origin = process.env.BRIEFREADY_TEST_ORIGIN || 'http://127.0.0.1:5173'
const request = 'Build a gallery website.'
const attachment = 'No online payments. Our budget is $500.'
type Case = { status: number; error?: string; mode?: string; expected: string }
const cases: Case[] = [
  { status: 429, error: 'AI request limit reached. Try again later.', expected: 'Gemini request limit was reached' },
  { status: 429, error: 'Try again shortly.', expected: 'analysis service is rate limited' },
  { status: 503, error: 'AI processing is temporarily disabled.', expected: 'temporarily disabled' },
  { status: 504, expected: 'timed out' },
  { status: 200, mode: 'Gemini provider rate limited • local rules', expected: 'provider quota or rate limit' },
  { status: 200, mode: 'Gemini service unavailable • local rules', expected: 'Gemini is temporarily unavailable' },
  { status: 200, mode: 'Gemini request timed out • local rules', expected: 'timed out' },
  { status: 200, mode: 'Gemini configuration unavailable • local rules', expected: 'local server configuration' },
  { status: 200, mode: 'Google Gemini (mock) • 0 model-checked candidates; human review required', expected: 'no supported suggestions' },
]
for (const scenario of cases) {
  test('analysis status and saved sources: ' + (scenario.mode || scenario.error || scenario.status), async ({ page }) => {
    let calls = 0
    let submitted: Doc[] = []
    let retried = false
    await page.route('**/api/analyze', async route => {
      calls++
      const body = route.request().postDataJSON()
      expect(body.consent).toBe(true)
      if (!retried) submitted = body.docs
      else expect(body.docs).toEqual(submitted)
      if (scenario.status === 200) {
        await route.fulfill({ json: create(body.docs, body.name, undefined, scenario.mode) })
      } else if (scenario.status === 504) {
        await route.fulfill({ status: 504, contentType: 'text/plain', body: 'Synthetic gateway timeout' })
      } else {
        await route.fulfill({ status: scenario.status, json: { error: scenario.error } })
      }
    })
    await page.goto(origin + '/#work')
    await page.getByLabel('Project name (optional)').fill('Synthetic quota review')
    await page.getByLabel('Client request', {exact: true}).fill(request)
    await page.getByLabel('Import client file').setInputFiles({
      name: 'Scope.txt', mimeType: 'text/plain', buffer: Buffer.from(attachment),
    })
    await expect(page.locator('.attachedSources')).toContainText('Scope.txt')
    await page.getByRole('checkbox', {name: 'Use Gemini for analysis'}).check()
    await page.getByRole('button', {name: 'Analyze request with Gemini'}).click()
    const live = scenario.mode?.startsWith('Google Gemini (')
    const processing = page.locator('.processing')
    await expect(processing).toContainText(live ? 'Live AI analysis' : 'Limited local analysis')
    await expect(processing).toContainText(scenario.expected)
    if (!live) await expect(processing).toContainText('Using local rules, not Gemini')
    await expect(page.locator('.overview')).toContainText('gallery website')
    expect(submitted.map(doc => doc.text)).toEqual([attachment, request])
    expect(calls).toBe(1)
    if (scenario.status === 429 && scenario.error?.startsWith('AI request')) {
      retried = true
      page.once('dialog', dialog => dialog.accept())
      await page.getByRole('button', {name: 'Retry with AI'}).click()
      await expect(processing.getByRole('status')).toContainText(scenario.expected)
      expect(calls).toBe(2) // Only the explicitly confirmed retry.
      await expect(page.locator('.stationHead')).toContainText('V1')
    }
    // Read the actual guest project record. No network or export-data transformation.
    const saved = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('briefready-core')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      try {
        return await new Promise(resolve => {
          const get = db.transaction('projects').objectStore('projects').getAll()
          get.onsuccess = () => resolve(get.result[0])
        })
      } finally { db.close() }
    })
    expect(saved).toMatchObject({format: 2, payload: {name: 'Synthetic quota review', versions: [{docs: submitted}]}})
    expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  })
}
