import { test, expect, type Page } from '@playwright/test'
import { festivalRequest } from './refinementFixture'
import { request, reply } from './scenario'
import { readFileSync } from 'node:fs'
test.use({
  launchOptions: {
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox', '--no-proxy-server', '--enable-unsafe-swiftshader'],
  },
  viewport: { width: 1380, height: 1000 },
  reducedMotion: 'reduce',
})
async function openTool(page: Page, name: string) {
  await page.getByRole('button', { name: 'Investigation tools', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Investigation tools' })
    .getByRole('button', { name: new RegExp('^' + name, 'i') })
    .click()
}
test('investigation', async ({ page: p }) => {
  test.setTimeout(180000)
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  await p.goto(process.env.OFFLINE || 'http://127.0.0.1:5173/')
  const click = (name: string) =>
    p.getByRole('button', { name, exact: true }).first().click({ timeout: 12000 })
  const shot = async (n: string) => {
    if (process.env.SHOTS) {
      await p.waitForTimeout(700)
      await p.screenshot({ path: process.env.SHOTS + '/' + n + '.jpg', quality: 88 })
    }
  }
  await shot('Landing')
  await click('Start a project brief')
  await p.getByPlaceholder('Project name').fill('Saffron review')
  await p.getByLabel('Client request').fill(request)
  await click('Analyze request')
  await p.getByText('Inspect sources & coverage').click()
  await p.locator('.requirements button').filter({ hasText: 'online payments' }).click({ timeout: 10000 })
  await expect(p.locator('mark')).toHaveText('We do not want online payments.')
  await shot('Evidence')
  await click('Inspect blockers')
  await expect(p.locator('.react-flow__node').first()).toBeVisible()
  await shot('Graph')
  await click('Review questions')
  await p.getByLabel('Client reply').fill(reply)
  await click('Propose changes')
  await expect(p.getByText(/Exclusion removed/)).toBeVisible()
  await p
    .getByText(/Exclusion removed/)
    .first()
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot('Change')
  await click('Approve changes')
  await expect(p.locator('.stationHead')).toContainText('V2')
  await openTool(p, 'Completion checklist')
  await click('Final verification')
  await p
    .getByText(/Exclusion removed/)
    .first()
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot('Guard')
  await click('View project brief')
  await shot('Brief')
  await p.getByText('Advanced developer exports').click()
  for (const ext of ['JSON', 'PDF']) {
    const dl = p.waitForEvent('download')
    await click('Download ' + ext)
    const download = await dl
    const file = readFileSync(await download.path())
    if (process.env.SHOTS) await download.saveAs(process.env.SHOTS + '/Example.' + ext.toLowerCase())
    if (ext === 'JSON') {
      const obj = JSON.parse(file.toString())
      expect(obj.version).toBe('V2')
      expect(obj.sections.Required).toContain('Razorpay')
      expect(obj.sections.Constraints).toContain('25,000')
    } else expect(file.subarray(0, 4).toString()).toBe('%PDF')
  }
  await p.reload()
  await click('Projects')
  await click('Saffron review · V2')
  await expect(p.locator('.stationHead')).toContainText('V2')
  await p.keyboard.press('Escape')
  await shot('Room')
  await p.setViewportSize({ width: 390, height: 844 })
  for (const n of '123456789') {
    await p.keyboard.press(n)
    await p.waitForTimeout(140)
    expect(await p.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy()
  }
})

test('structured handover and project checkpoint recovery', async ({ page }) => {
  const failures: string[] = []
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(process.env.OFFLINE || 'http://127.0.0.1:5173/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('Start a project brief')
  await page.getByPlaceholder('Project name').fill('Portal test')
  await page
    .getByLabel('Client request')
    .fill('Build an intake form. No payments. Launch January 9 or January 10.')
  await click('Analyze request')
  await openTool(page, 'Completion checklist')
  await expect(page.getByText(/missing or invalid input/)).toBeVisible()
  await click('4 Brief')
  await page.getByText('Edit notes').click()
  await page.getByLabel('Delivery notes').fill('Team review with the client.')
  await click('Save notes')
  await expect(page.locator('.stationHead')).toContainText('V2')
  await expect(
    page.locator('.paper').getByText('Team review with the client.', { exact: true }),
  ).toBeVisible()
  await click('Projects')
  const downloading = page.waitForEvent('download')
  await click('Export backup')
  const downloaded = await downloading
  const data = JSON.parse(readFileSync(await downloaded.path(), 'utf8'))
  expect(data.format).toBe(2)
  expect(data.payload.versions.at(-1).notes).toContain('Team review with the client.')
  await page.getByLabel('Import project backup').setInputFiles(await downloaded.path())
  await expect(page.locator('.stationHead')).toContainText('V2')

  // Seed an unreadable latest revision beside the genuine checkpoint from V1.
  await page.evaluate(async (id) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('briefready-core')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('projects', 'readwrite')
        tx.objectStore('projects').put({ format: 2, payload: {}, checksum: 'bad' }, id)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
    })
  }, data.payload.id)
  await click('Projects')
  await expect(page.getByText(/previous checkpoint is available/)).toBeVisible()
  await click('Recover as a copy')
  await expect(page.locator('.stationHead')).toContainText('V1')
  expect(failures).toEqual([])
})

test('opens V1 database and migrates on the first save', async ({ page }) => {
  const { create } = await import('../src/core/engine')
  const state = {
    ...create([{ name: 'V1 fixture', id: 'd', origin: 'text', text: 'Build search.' }], 'Legacy case'),
    rev: 1,
  }
  await page.goto(process.env.OFFLINE || 'http://127.0.0.1:5173/')
  await page.evaluate(async (saved) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('briefready-core', 1)
      req.onerror = () => reject(req.error)
      req.onupgradeneeded = () => req.result.createObjectStore('projects')
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('projects', 'readwrite')
        tx.objectStore('projects').put(saved, saved.id)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
    })
  }, state)
  await page.getByRole('button', { name: 'Start a project brief', exact: true }).click()
  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: 'Legacy case · V1', exact: true }).click()
  await openTool(page, 'Completion checklist')
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: /^Request approval for AC-/ }).first().click()
  await expect(page.locator('.stationHead')).toContainText('V2')
  await expect(page.getByRole('region', { name: 'Acceptance criteria' }).getByText('Recorded as user-approved.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Acceptance criteria' }).getByRole('listitem').filter({hasText: 'Recorded as user-approved.'}).getByText('R1', { exact: true })).toBeVisible()
})

test('matches original image bytes before transcript confirmation', async ({ page }) => {
  const { create } = await import('../src/core/engine')
  const { createHash } = await import('node:crypto')
  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ssAAAAASUVORK5CYII=',
    'base64',
  )
  const hash = createHash('sha256').update(image).digest('hex')
  const fixture = {
    ...create(
      [
        {
          id: 'm1',
          name: 'Test image • AI transcript 1 • image • SHA256 ' + hash,
          text: 'No payments.',
          origin: 'transcript',
        },
      ],
      'Mock media fixture',
    ),
    rev: 1,
  }
  await page.goto(process.env.OFFLINE || 'http://127.0.0.1:5173/')
  await page.evaluate(async (saved) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('briefready-core', 1)
      req.onerror = () => reject(req.error)
      req.onupgradeneeded = () => req.result.createObjectStore('projects')
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('projects', 'readwrite')
        tx.objectStore('projects').put(saved, saved.id)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error)
      }
    })
  }, fixture)
  await page.getByRole('button', { name: 'Start a project brief', exact: true }).click()
  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: 'Mock media fixture · V1', exact: true }).click()
  const approve = page.getByRole('button', { name: 'Confirm this interpretation', exact: true })
  await expect(approve).toBeDisabled()
  const uploader = page.getByLabel('Open original media for comparison')
  await uploader.setInputFiles({
    name: 'else.png',
    mimeType: 'image/png',
    buffer: Buffer.from('wrong image'),
  })
  await expect(page.getByText(/fingerprint must match/)).toBeVisible()
  await expect(approve).toBeDisabled()
  await uploader.setInputFiles({ name: 'source.png', mimeType: 'image/png', buffer: image })
  await expect(page.getByRole('img', { name: 'Original evidence for comparison' })).toBeVisible()
  await expect(approve).toBeEnabled()
  page.once('dialog', (dialog) => dialog.accept())
  await approve.click()
  await expect(page.locator('.stationHead')).toContainText('V2')
})

const startUrl = process.env.OFFLINE || 'http://127.0.0.1:5173/'
test('first visit, keyboard, opt-in sample, custom scope, reply approval and room', async ({ page: p }) => {
  test.setTimeout(120000)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl + '?utm_source=demo')
  await expect(p.getByText(/Turn unclear client requests/)).toBeVisible()
  await button('Start a project brief').focus()
  await p.keyboard.press('Enter')
  const input = p.getByLabel('Client request', { exact: true })
  await expect(input).toHaveValue('')
  await button('Use a sample request').click()
  await expect(input).toHaveValue(/restaurant/)
  await button('Clear sample').click()
  await input.fill(
    'Build an online shop. No online payments. Budget is ₹35,000. Launch January 15 or January 25.',
  )
  await expect(button('Use a sample request')).toHaveCount(0)
  await button('Analyze request').click()
  await expect(p.locator('.overview')).toContainText('No online payments')
  await p.getByText('1 open decision').click()
  await expect(p.locator('.overview')).toContainText('Which launch date')
  await expect(p.locator('.requirements')).toBeHidden()
  await button('Review questions').click()
  await p.getByLabel('Client reply').fill('Launch January 25.')
  await button('Back').click()
  await button('Review questions').click()
  await expect(p.getByLabel('Client reply')).toHaveValue('Launch January 25.')
  await button('Propose changes').click()
  await expect(button('Approve changes')).toBeVisible()
  await button('4 Brief').click()
  await expect(p.locator('.stationHead')).toContainText('need approval')
  await p.getByText(/Client changes need approval/).click()
  await button('Approve changes').click()
  await expect(p.locator('.stationHead')).toContainText('V2')
  await button('View project brief').click()
  await expect(p.locator('.paper')).toContainText('January 25')
  await expect(p.locator('.paper')).not.toContainText('Which launch date')
  await p.getByText('Edit notes').click()
  await p.getByLabel('Delivery notes').fill('Check with owner')
  await button('2 Review').click()
  await button('4 Brief').click()
  await expect(p.getByLabel('Delivery notes')).toHaveValue('Check with owner')
  await button('Back to room').click()
  await button('Project brief').click()
  await expect(p.locator('.stationHead')).toContainText('V2')
  await openTool(p, 'Evaluation lab')
  await expect(p.getByText(/No independent benchmark/)).toBeVisible()
})
for (const width of [390, 768]) {
  test('touch, reduced motion, WebGL fallback and export at ' + width, async ({ browser }) => {
    test.setTimeout(90000)
    const p = await browser.newPage({
      viewport: { width, height: 860 },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    await p.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        value: function (type: string, ...args: unknown[]) {
          return type.startsWith('webgl') ? null : Reflect.apply(context, this, [type, ...args])
        },
      })
    })
    await p.goto(startUrl)
    await p
      .getByRole('button', { name: /Try a guided demo/i })
      .first()
      .tap()
    await expect(p.locator('.fileFallback')).toBeVisible()
    await p.getByRole('button', { name: 'Compare letters' }).tap()
    await expect(p.locator('.caseStory')).toContainText('Razorpay')
    await p.getByLabel('BriefReady home').tap()
    await p.getByText('Start a project brief', { exact: true }).tap()
    await p.getByLabel('Client request', { exact: true }).fill('Create an event website. No payments.')
    await p.getByText('Analyze request').tap()
    await expect(p.locator('.overview')).toBeVisible()
    expect(
      await p.evaluate(
        () =>
          document.querySelector('header')!.getBoundingClientRect().bottom <=
          document.querySelector('.journey')!.getBoundingClientRect().top + 1,
      ),
    ).toBeTruthy()
    await p.getByRole('button', { name: '4 Brief' }).tap()
    await expect(p.getByText('Download PDF')).toBeVisible()
    await p.getByLabel('Jump to section').selectOption('Coding prompt')
    await expect(p.locator('[id="brief-Coding prompt"]')).toBeVisible()
    expect(await p.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy()
    await p.close()
  })
}
test('offline and import errors retain the original request', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto(startUrl + '#work')
  const input = p.getByLabel('Client request', { exact: true })
  await input.fill('Build a gallery.')
  if (!process.env.OFFLINE) {
    const upload = p.getByLabel('Import client file')
    await upload.setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) })
    await expect(p.getByRole('alert')).toContainText('nonempty')
    await upload.setInputFiles({
      name: 'scope.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('No payments.'),
    })
    await expect(p.getByText(/scope.txt/)).toBeVisible()
    await p.route('**/api/analyze', (route) => route.abort())
  } else await expect(p.getByText(/Offline preview/)).toBeVisible()
  await expect(input).toHaveValue('Build a gallery.')
  await p.getByText('Analyze request').click()
  await expect(p.locator('.stationHead')).toContainText('Limited local analysis')
  await expect(p.locator('.overview')).toContainText('gallery')
})
test('sample brief retains its advanced contents and clearly separates previews', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto(startUrl + '#brief')
  await expect(p.locator('.paper')).toContainText('Saffron Table')
  await expect(p.locator('.paper')).not.toContainText('JSON specification')
  await p.getByText('Advanced developer exports', { exact: true }).click()
  await p.getByRole('button', { name: 'Preview JSON specification', exact: true }).click()
  await expect(p.getByRole('dialog').locator('pre')).toContainText('"authorized": false')
  await p.getByRole('button', { name: 'Close', exact: true }).click()
  await p.getByText('Sample package previews').click()
  await expect(p.getByText(/For real PDF/)).toBeVisible()
  await expect(p.getByText('Download PDF')).toHaveCount(0)
})

test('festival review, evidence, title and exact question export', async ({ page: p }) => {
  test.setTimeout(120000)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await p.getByPlaceholder('Project name').fill('Web')
  await p.getByLabel('Client request', { exact: true }).fill(festivalRequest)
  await button('Analyze request').click()
  await expect(p.getByText('Limited local analysis', { exact: true })).toBeVisible()
  await expect(p.locator('.overview h2')).toHaveText('College Technical Festival Website')
  await expect(p.locator('.requirementIndex')).toContainText('ready before February 10')
  await p.getByRole('button', { name: /^Source for We do not need/ }).click()
  await expect(p.locator('mark')).toHaveText('We do not need a mobile application.')
  await button('Investigation tools').focus()
  await p.keyboard.press('Enter')
  const dialog = p.getByRole('dialog', { name: 'Investigation tools' })
  await expect(dialog).toBeVisible()
  const firstTool = dialog.getByRole('button', { name: /^Dependencies and blockers/ })
  await expect(firstTool).toBeVisible()
  const box = await firstTool.boundingBox()
  expect(box?.height).toBeLessThan(140)
  await p.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(button('Investigation tools')).toBeFocused()
  await button('Review questions').click()
  await p.getByText('All open decisions', { exact: true }).click()
  const questions = await p.locator('.questionDesk ol button').allTextContents()
  expect(questions).toHaveLength(5)
  expect(questions.join(' ')).not.toMatch(/Please clarify|delivery date|mobile application/)
  await button('When will the event take place?').click()
  await expect(p.locator('.decisionFocus h2')).toHaveText('When will the event take place?')
  await p.getByLabel('Client reply').fill('The event will take place on February 12.')
  await button('Propose changes').click()
  await button('Approve changes').click()
  await button('View project brief').click()
  await expect(p.locator('[id="brief-Questions"]')).not.toContainText('When will the event take place?')
  await button('Edit title').click()
  await p.getByLabel('Project title').fill('Technical Festival Review Brief')
  await button('Save title').click()
  await expect(p.locator('.paper h2')).toHaveText('Technical Festival Review Brief')
  await p.getByText('Advanced developer exports', { exact: true }).click()
  const download = p.waitForEvent('download')
  await button('Download JSON').click()
  const result = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(result.title).toMatch(/^Technical Festival Review Brief/)
  expect(result.sections.Questions).toBe(
    questions.filter((q) => q !== 'When will the event take place?').join('\n'),
  )
})

test('AI processing disclosure and safe retry', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto(startUrl + '#work')
  await p.getByLabel('Client request', { exact: true }).fill('Build a search portal.')
  await p.getByText('Analyze request', { exact: true }).click()
  await expect(p.getByText('Limited local analysis', { exact: true })).toBeVisible()
  if (process.env.OFFLINE) {
    await expect(p.getByText(/standalone preview runs offline/i)).toBeVisible()
    await expect(p.getByRole('button', { name: 'Retry with AI' })).toHaveCount(0)
    return
  }
  p.once('dialog', (d) => d.accept())
  await p.getByRole('button', { name: 'Retry with AI' }).click()
  await expect(p.getByRole('status').filter({ hasText: 'local server configuration' })).toBeVisible()
  await expect(p.locator('.stationHead')).toContainText('V1')
  await p.route('**/api/analyze', async (route) => {
    const body = route.request().postDataJSON()
    const { create } = await import('../src/core/engine')
    await route.fulfill({
      json: create(
        body.docs,
        body.name,
        undefined,
        'Google Gemini (mock) • 0 model-checked candidates; human review required',
      ),
    })
  })
  p.once('dialog', (d) => d.accept())
  await p.getByRole('button', { name: 'Retry with AI' }).click()
  await expect(p.getByText('Live AI analysis', { exact: true })).toBeVisible()
  await expect(p.locator('.stationHead')).toContainText('V1')
  await expect(p.locator('.requirementIndex')).toContainText('Build a search portal.')
})

test('client PDF and developer JSON reflect the same dental brief', async ({ page: p }) => {
  test.setTimeout(120000)
  await p.addInitScript(() => {
    const output: string[] = []
    const draw = CanvasRenderingContext2D.prototype.fillText
    Object.defineProperty(window, 'briefPdfText', { value: output })
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      if (this.canvas.width === 1240 && this.canvas.height === 1754) output.push(text)
      return maxWidth === undefined ? draw.call(this, text, x, y) : draw.call(this, text, x, y, maxWidth)
    }
  })
  await p.goto(startUrl)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await button('Start a project brief').click()
  await p.getByPlaceholder('Project name').fill('Dental clinic website')
  await p
    .getByLabel('Client request', { exact: true })
    .fill(
      'We need a website for our dental clinic with Home and Contact pages. Include appointment booking only if it fits the budget. We do not need a mobile application. Our maximum budget is ₹45,000. The website must be ready before March 14.',
    )
  await button('Analyze request').click()
  await button('4 Brief').click()
  const paper = p.locator('.paper')
  await expect(paper).toContainText('Draft brief')
  await expect(paper).toContainText('Project completion checklist')
  await expect(paper).toContainText('Verify that the total approved project cost does not exceed ₹45,000.')
  await expect(paper).not.toContainText('formatVersion')
  const checks = await paper.locator('.completionRow p').allTextContents()
  const matchingQuotes = paper
    .locator('.evidenceGroup blockquote')
    .filter({ hasText: 'with Home and Contact pages' })
  await expect(matchingQuotes).toHaveCount(1)
  await expect(paper.getByText(/Characters \d+/).first()).toBeHidden()
  const pdfEvent = p.waitForEvent('download')
  await button('Download PDF').click()
  const pdfFile = readFileSync((await (await pdfEvent).path())!)
  const { PDFDocument, PDFName } = await import('pdf-lib')
  const pdf = await PDFDocument.load(pdfFile)
  expect(pdf.getTitle()).toBe('Dental clinic website · Draft brief')
  expect(pdf.getPageCount()).toBeGreaterThan(0)
  expect(pdf.catalog.get(PDFName.of('Names'))).toBeUndefined()
  const rendered = await p.evaluate(() => Reflect.get(window, 'briefPdfText') as string[])
  expect(rendered.join(' ')).toContain('does not exceed ₹45,000')
  expect(rendered.join(' ')).not.toMatch(/formatVersion|Coding prompt|Characters \d+/)
  expect(
    rendered.filter((row) => row.startsWith('“') && row.includes('with Home and Contact pages')),
  ).toHaveLength(1)
  await p.getByText('Advanced developer exports', { exact: true }).click()
  await button('Preview JSON specification').click()
  const modal = p.getByRole('dialog', { name: 'JSON specification' })
  const visual = await modal.locator('pre').textContent()
  const jsonEvent = p.waitForEvent('download')
  await modal.getByRole('button', { name: 'Download', exact: true }).click()
  const json = readFileSync((await (await jsonEvent).path())!, 'utf8')
  expect(json).toBe(visual)
  const data = JSON.parse(json)
  expect(data.completionChecklist.map((c: { test: string }) => c.test)).toEqual(checks)
  for (const heading of data.sections.map((s: { heading: string }) => s.heading))
    expect(rendered).toContain(heading)
})

test('brief approval and recorded test results require separate actions', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.goto(startUrl)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await button('Start a project brief').click()
  await p
    .getByLabel('Client request', { exact: true })
    .fill('Build a client portal. Our budget is $500. Launch January 10.')
  await button('Analyze request').click()
  await button('4 Brief').click()
  const checklist = p.locator('.completionRow').first()
  await expect(checklist).toContainText('No result recorded')
  p.once('dialog', (dialog) => dialog.accept())
  await checklist.getByRole('button', { name: 'Record criterion approval' }).click()
  await expect(checklist).toContainText('Approved in project')
  await expect(checklist).toContainText('No result recorded')
  p.once('dialog', (dialog) => dialog.accept())
  await checklist.getByRole('button', { name: 'Record passed test' }).click()
  await expect(checklist).toContainText('Passed · recorded')
  await expect(p.locator('.approvalStamp')).toContainText('Draft brief')
  p.once('dialog', (dialog) => dialog.accept())
  await button('Record brief approval').click()
  await expect(p.locator('.approvalStamp')).toContainText('Approved brief')
})

test('partner sample, context, preview, dependency and saved exports share the current project', async ({ page: p }) => {
  test.setTimeout(120000)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  const requestInput = p.getByLabel('Client request', { exact: true })
  const library = p.getByLabel('Sample request library')
  const name = 'BR-S05 · Portfolio — Paper Kite Studio'
  await expect(library.locator('option')).toHaveCount(6)
  await library.selectOption({ label: name })
  await expect(requestInput).toHaveValue(/responsive portfolio/)
  await button('Clear sample').click()
  await expect(requestInput).toHaveValue('')
  await library.selectOption({ label: name })
  await requestInput.fill((await requestInput.inputValue()) + ' Include a testimonials page.')
  await p.getByPlaceholder('Project name').fill('Partner portfolio')
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-library.jpg', fullPage: true })
  await button('Analyze request').click()
  await expect(p.locator('.stationHead')).toContainText('Sample source included')
  await button('1 Request').click()
  await expect(p.getByText('Sample request • ' + name + ' / text', { exact: true })).toBeVisible()
  await button('3 Questions').click()
  const industry = p.getByLabel('Industry context')
  await expect(industry).toHaveValue('auto')
  await expect(industry.locator('option:checked')).toHaveText('Auto · portfolio')
  await industry.selectOption('general')
  await expect(industry).toHaveValue('general')
  await button('Preview client message').click()
  const draft = p.getByLabel('Client message preview')
  await expect(draft).toHaveValue(/Subject: Project Clarifications/)
  await button('WhatsApp').click()
  await expect(draft).toHaveValue(/^Hi!/)
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-message.jpg', fullPage: true })
  await button('Close').click()
  await openTool(p, 'Dependencies and blockers')
  await p.getByText('Inspect deliverables', { exact: true }).click()
  const inspection = p.getByRole('checkbox', { name: /^Request inspection for / }).first()
  const selected = (await inspection.getAttribute('aria-label'))!.match(/\(([^)]+)\)$/)![1]
  await inspection.check()
  await expect(p.getByLabel('Inspect node')).toHaveValue(selected)
  await expect(p.locator('.stationHead')).toContainText('V1')
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-deliverables.jpg', fullPage: true })
  await button('4 Brief').click()
  await p.getByText('Advanced developer exports', { exact: true }).click()
  for (const format of ['Markdown brief', 'Text brief']) {
    await button('Preview ' + format).click()
    await expect(p.getByRole('dialog').locator('pre')).toContainText('V1')
    await expect(p.getByRole('dialog').locator('pre')).toContainText('Deliverable register')
    await expect(p.getByRole('dialog').locator('pre')).toContainText('Blockers:')
    await expect(p.getByRole('dialog').locator('pre')).toContainText('Saved brief status')
    await expect(p.getByRole('dialog').locator('pre')).toContainText('Recorded completion results')
    const expected = await p.getByRole('dialog').locator('pre').textContent()
    const pending = p.waitForEvent('download')
    await button('Download').click()
    const downloaded = await pending
    expect(readFileSync(await downloaded.path(), 'utf8')).toBe(expected)
    await button('Close').click()
  }
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-brief.jpg', fullPage: true })
  await button('Projects').click()
  await button('New investigation').click()
  await requestInput.fill('Build a gallery.')
  await p.getByPlaceholder('Project name').fill('Second fictional project')
  await button('Analyze request').click()
  await expect(p.locator('.stationHead')).not.toContainText('Sample source included')
  await button('3 Questions').click()
  await expect(industry.locator('option:checked')).toHaveText('Auto · general')
  await button('Projects').click()
  await button('Partner portfolio · V1').click()
  await expect(p.locator('.stationHead')).toContainText('Sample source included')
  await button('1 Request').click()
  await button('Edit original as a copy').click()
  await expect(requestInput).toHaveValue(/testimonials page/)
  await button('Clear sample').click()
  await expect(library).toBeVisible()
})

test('partner lab scores only local development observations and clears on project changes', async ({ page: p }) => {
  test.setTimeout(90000)
  await p.setViewportSize({width: 390, height: 844})
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await expect(p.getByLabel('Sample request library')).toBeVisible()
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true)
  await p.getByLabel('Sample request library').selectOption({ label: 'BR-S01 · Restaurant — Copper Leaf Cafe' })
  await button('Clear sample').click()
  await p.getByLabel('Client request', { exact: true }).fill('Build a search form.')
  await button('Analyze request').click()
  await button('3 Questions').click()
  await button('Preview client message').click()
  await expect(p.getByLabel('Client message preview')).toHaveValue(/Subject:/)
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true)
  await button('Close').click()
  await openTool(p, 'Evaluation lab')
  await expect(p.getByText('Not evaluated', { exact: true })).toBeVisible()
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-lab-empty-mobile.jpg', fullPage: true })
  const gold = {id: 'synthetic-fixture', split: 'development', request: 'Build a search form.',
    requirements: ['search'], decisions: [], expectedChanges: [], regressions: []}
  const offline = {requirements: ['search'], decisions: [], changes: [], regressions: [],
    quoteValid: [true], confirmedSupported: [true], semanticErrors: [false], covered: [true], relevant: []}
  const picker = p.getByLabel('Open development observations')
  const upload = (value: unknown) => picker.setInputFiles({
    name: 'synthetic-test-only.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
  })
  await upload([gold])
  await expect(p.getByRole('alert')).toContainText('offline observations')
  await upload([{gold, offline}])
  await expect(p.getByRole('list', { name: 'Reported evaluation metrics' })).toBeVisible()
  await expect(p.getByText('Requirements F1', {exact: true})).toBeVisible()
  await expect(p.getByText('Case 1 of 1', {exact: true})).toBeAttached()
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true)
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-lab-mobile.jpg', fullPage: true })
  await button('Clear local results').click()
  await expect(p.getByText('Not evaluated', {exact: true})).toBeVisible()
  await upload([{gold: {...gold, split: 'held-out'}, offline}])
  await expect(p.getByRole('alert')).toContainText('held-out')
  await expect(p.getByText('Not evaluated', {exact: true})).toBeVisible()
})

test('partner criterion approval is saved separately and rollback restores the prior state', async ({ page: p }) => {
  test.setTimeout(90000)
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await p.getByLabel('Client request', { exact: true }).fill('Build a client portal. Our budget is $500. Launch January 10.')
  await button('Analyze request').click()
  await openTool(p, 'Completion checklist')
  const requestApproval = p.getByRole('button', {name: /^Request approval for AC-/}).first()
  p.once('dialog', d => d.dismiss())
  await requestApproval.click()
  await expect(p.locator('.stationHead')).toContainText('V1')
  p.once('dialog', d => d.accept())
  await requestApproval.click()
  await expect(p.locator('.stationHead')).toContainText('V2')
  await expect(p.getByText('Recorded as user-approved.', {exact: true})).toBeVisible()
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/Partner-criteria.jpg', fullPage: true })
  await button('4 Brief').click()
  await expect(p.locator('.completionRow').first()).toContainText('No result recorded')
  await openTool(p, 'Client updates')
  await p.getByText('Version history & restoration', {exact: true}).click()
  p.once('dialog', d => d.accept())
  await button('V1 · Initial source').click()
  await expect(p.locator('.stationHead')).toContainText('V3')
  await openTool(p, 'Completion checklist')
  await expect(requestApproval).toBeVisible()
  await expect(p.getByText('Recorded as user-approved.', {exact: true})).toHaveCount(0)
})

test('industry suggestions keep excluded prices out of the active content decision', async ({ page: p }) => {
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await p.getByPlaceholder('Project name').fill('Harbor Restaurant Website')
  await p.getByLabel('Client request', { exact: true }).fill(
    'Build a restaurant website. Who will provide and maintain the menu, prices and food photographs? No prices on the website. Our maximum budget is ₹30,000.',
  )
  await button('Analyze request').click()
  await button('3 Questions').click()
  await expect(p.getByLabel('Industry context').locator('option:checked')).toHaveText('Auto · restaurant')
  const decision = p.getByRole('heading', { name: 'Who supplies the photographs and content?' })
  if (!(await decision.isVisible())) await button('Skip for now ›').click()
  await expect(decision).toBeVisible()
  await expect(p.getByText('Industry wording suggestion', { exact: true })).toHaveCount(0)
  if (process.env.MAINTAINER_SHOTS) await p.screenshot({ path: process.env.MAINTAINER_SHOTS + '/01-Scoped-industry-question.jpg' })
  await button('Preview client message').click()
  const draft = p.getByLabel('Client message preview')
  await expect(draft).toHaveValue(/Who supplies the photographs and content\?/)
  await expect(draft).not.toHaveValue(/provide and maintain the menu, prices/)
})

test('approved Markdown and plain text downloads agree with the ivory brief', async ({ page: p }) => {
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await p.getByPlaceholder('Project name').fill('Independent Portal Review')
  await p.getByLabel('Client request', { exact: true }).fill(
    'Build a client portal. Our budget is $500. Launch January 10.',
  )
  await button('Analyze request').click()
  await button('4 Brief').click()
  p.once('dialog', dialog => dialog.accept())
  await button('Record brief approval').click()
  await expect(p.locator('.approvalStamp')).toContainText('Approved brief')
  await p.getByText('Advanced developer exports', { exact: true }).click()
  for (const [format, expected, shot] of [
    ['Markdown brief', '# Independent Portal Review · Approved brief', '02a-Approved-Markdown.jpg'],
    ['Text brief', 'Independent Portal Review · Approved brief', '02b-Approved-Plain-text.jpg'],
  ]) {
    await button('Preview ' + format).click()
    const modal = p.getByRole('dialog', { name: format })
    const text = await modal.locator('pre').textContent()
    expect(text?.split('\n').slice(0, 2)).toContain(expected)
    expect(text?.split('\n').slice(0, 2).join('\n')).not.toContain('Scope draft')
    if (process.env.MAINTAINER_SHOTS) await p.screenshot({ path: process.env.MAINTAINER_SHOTS + '/' + shot })
    const pending = p.waitForEvent('download')
    await modal.getByRole('button', { name: 'Download', exact: true }).click()
    expect(readFileSync((await (await pending).path())!, 'utf8')).toBe(text)
    await button('Close').click()
  }
  await button('Preview JSON specification').click()
  const spec = await p.getByRole('dialog', { name: 'JSON specification' }).locator('pre').textContent()
  expect(JSON.parse(spec!).project.status).toBe('Approved brief')
})

test('Evaluation Lab rejects malformed labels and keeps genuine match scores', async ({ page: p }) => {
  const button = (name: string) => p.getByRole('button', { name, exact: true })
  await p.goto(startUrl)
  await button('Start a project brief').click()
  await p.getByLabel('Client request', { exact: true }).fill('Build a search form.')
  await button('Analyze request').click()
  await openTool(p, 'Evaluation lab')
  const picker = p.getByLabel('Open development observations')
  const gold = {id: 'synthetic-fixture', split: 'development', request: 'Build a search form.',
    requirements: ['search', 'filter'], decisions: [], expectedChanges: [], regressions: []}
  const offline = {requirements: ['search', 'sort'], decisions: [], changes: [], regressions: [],
    quoteValid: [true, false], confirmedSupported: [true], semanticErrors: [], covered: [], relevant: []}
  const upload = (value: unknown) => picker.setInputFiles({
    name: 'synthetic-test-only.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
  })
  const requirementsF1 = p.getByRole('listitem').filter({ hasText: 'Requirements F1' })
  await upload([{gold, offline}])
  await expect(requirementsF1).toContainText('50%')
  await upload([{gold: {...gold, requirements: [' ']}, offline: {...offline, requirements: [' ']}}])
  await expect(p.getByRole('alert')).toContainText('Invalid labels in case 1 (gold.requirements)')
  await expect(p.getByText('Not evaluated', { exact: true })).toBeVisible()
  await expect(requirementsF1).toHaveCount(0)
  if (process.env.MAINTAINER_SHOTS) await p.screenshot({ path: process.env.MAINTAINER_SHOTS + '/03a-Invalid-labels-rejected.jpg' })
  await upload([{gold, offline: {...offline, changes: [null]}}])
  await expect(p.getByRole('alert')).toContainText('Invalid labels in case 1 (offline.changes)')
  await upload([{gold, offline}])
  await expect(requirementsF1).toContainText('50%')
  await expect(p.getByRole('alert')).toHaveCount(0)
  if (process.env.MAINTAINER_SHOTS) {
    await requirementsF1.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await p.screenshot({ path: process.env.MAINTAINER_SHOTS + '/03b-Valid-labels-scored.jpg' })
  }
})
