import { test, expect } from '@playwright/test'

test.use({
  launchOptions: {
    executablePath: process.env.CHROME_PATH,
    args: ['--no-sandbox', '--no-proxy-server', '--enable-unsafe-swiftshader'],
  },
  viewport: { width: 1280, height: 900 },
  reducedMotion: 'reduce',
})

test('Gmail consumes each successful grant and safely replaces the Client request', async ({ page }) => {
  const origin = process.env.BRIEFREADY_TEST_ORIGIN || 'http://127.0.0.1:5173'
  const actions: { action: string; handle?: string; id?: string }[] = []
  let currentHandle = ''
  let active = false
  let failClose = false
  const mail = [
    'From: client@example.invalid\r\nSubject: Original\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nBuild a cafe.\u200b',
    'From: client@example.invalid\r\nSubject: HTML replacement\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n<html><head><style>.secret{}</style></head><body><p>Build a gallery.</p><p>Launch soon.\u200b</p><script>doNotInclude()</script></body></html>',
    [
      'From: client@example.invalid',
      'Subject: Multipart replacement',
      'MIME-Version: 1.0',
      'Content-Type: multipart/alternative; boundary="part"',
      '',
      '--part',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      'Build an archive portal.',
      '--part',
      'Content-Type: text/html; charset=UTF-8',
      '',
      '<p>Build an archive portal.</p>',
      '--part--',
      '',
    ].join('\r\n'),
  ]
  const messageList = [
    { id: 'one', subject: 'Original', size: 100 },
    { id: 'two', subject: 'HTML replacement', size: 120 },
    { id: 'three', subject: 'Multipart replacement', size: 140 },
    { id: 'failed', subject: 'Temporary retrieval failure', size: 160 },
  ]

  await page.context().route('https://accounts.google.com/**', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: `<script>location.href=${JSON.stringify(origin + '/oauth-mock')}</script>`,
    })
  })
  await page.context().route(origin + '/oauth-mock', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<script>window.opener.postMessage({handle:' + JSON.stringify(currentHandle) + '},location.origin);window.close()</script>',
    })
  })
  await page.route('**/api/google', async route => {
    const body = route.request().postDataJSON() as { action: string; handle?: string; id?: string }
    actions.push(body)
    if (body.action === 'mail') {
      currentHandle = 'synthetic-session-' + actions.filter(item => item.action === 'mail').length
      active = true
      await route.fulfill({
        json: { url: 'https://accounts.google.com/o/oauth2/v2/auth?state=synthetic' },
      })
    } else if (!active || body.handle !== currentHandle) {
      await route.fulfill({ status: 401, json: { error: 'Reconnect Gmail to continue.' } })
    } else if (body.action === 'search') {
      await route.fulfill({ json: { messages: messageList } })
    } else if (body.action === 'import') {
      if (body.id === 'failed') {
        await route.fulfill({ status: 502, json: { error: 'Synthetic Gmail retrieval failed.' } })
        return
      }
      const source = mail[body.id === 'one' ? 0 : body.id === 'two' ? 1 : 2]
      active = false
      await route.fulfill({ json: { data: Buffer.from(source).toString('base64') } })
    } else if (body.action === 'close') {
      if (failClose) {
        failClose = false
        await route.fulfill({status: 503, json: {error: 'Synthetic close failure'}})
        return
      }
      active = false
      await route.fulfill({ json: {} })
    } else {
      await route.fulfill({ status: 400, json: { error: 'Unexpected synthetic Gmail action.' } })
    }
  })

  let analyzed: { docs: { name: string; text: string; origin: string }[] } | undefined
  await page.route('**/api/analyze', async route => {
    analyzed = route.request().postDataJSON() as typeof analyzed
    await route.continue()
  })
  await page.goto(origin)
  await page.getByRole('button', { name: 'Start a project brief', exact: true }).click()
  await page.getByRole('button', { name: 'Import email', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Import email' })

  await expect(dialog).toContainText('only to authorized testing accounts')
  await expect(dialog).toContainText('No refresh tokens or persistent mailbox credentials')
  await expect(dialog).toContainText('retrieves only the email message you select')
  const connect = async () => {
    await dialog.getByRole('button', { name: 'Connect Gmail', exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Search Gmail', exact: true })).toBeVisible()
  }
  await connect()
  await expect(dialog.getByRole('button', { name: 'Original', exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Original', exact: true }).click()
  const request = page.getByRole('textbox', { name: 'Client request', exact: true })
  await expect(request).toHaveValue('Build a cafe.')
  await expect(dialog.getByRole('status')).toContainText('Gmail disconnected')
  await expect(dialog).toBeVisible()

  await expect(dialog.getByRole('button', { name: 'Connect Gmail', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Original', exact: true })).toHaveCount(0)
  await connect()
  await dialog.getByRole('button', { name: 'Temporary retrieval failure', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('Synthetic Gmail retrieval failed.')
  await expect(request).toHaveValue('Build a cafe.')
  await expect(dialog.getByRole('button', { name: 'Search Gmail', exact: true })).toBeVisible()

  await dialog.getByRole('button', { name: 'Search Gmail', exact: true }).click()
  page.once('dialog', confirmation => confirmation.dismiss())
  await dialog.getByRole('button', { name: 'HTML replacement', exact: true }).click()
  await expect(request).toHaveValue('Build a cafe.')
  await expect(dialog.getByRole('status')).toContainText('Existing Client request kept')

  await connect()
  page.once('dialog', confirmation => confirmation.accept())
  await dialog.getByRole('button', { name: 'HTML replacement', exact: true }).click()
  await expect(request).toHaveValue('Build a gallery.\nLaunch soon.')
  await expect(dialog.getByRole('status')).toContainText('Gmail disconnected')

  await connect()
  page.once('dialog', confirmation => confirmation.accept())
  await dialog.getByRole('button', { name: 'Multipart replacement', exact: true }).click()
  await expect(request).toHaveValue('Build an archive portal.')
  await expect(dialog.getByRole('status')).toContainText('Gmail disconnected')

  await connect()
  // Do not claim disconnection if the server cannot confirm it.
  failClose = true
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('alert')).toContainText('Could not confirm Gmail disconnect')
  await expect(dialog).toBeVisible()
  expect(active).toBe(true)
  // Escape closes the dialog and explicitly revokes an active grant.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  expect(active).toBe(false)
  expect(actions.filter(item => item.action === 'close')).toHaveLength(2)
  await page.getByRole('button', { name: 'Import email', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Connect Gmail', exact: true })).toBeVisible()
  await connect()
  await dialog.getByRole('button', { name: 'Disconnect Gmail', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Connect Gmail', exact: true })).toBeVisible()
  expect(active).toBe(false)
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()

  // Removing the imported request must not retain its old provenance.
  await request.fill('')
  await expect(request).toHaveValue('')
  await page.getByRole('button', { name: 'Import email', exact: true }).click()
  await connect()
  await dialog.getByRole('button', { name: 'Multipart replacement', exact: true }).click()
  await expect(request).toHaveValue('Build an archive portal.')
  await expect(dialog.getByRole('status')).toContainText('Gmail disconnected')
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()
  expect(actions.filter(item => item.action === 'close')).toHaveLength(3)
  expect(actions.filter(item => item.action === 'mail')).toHaveLength(7)
  expect(active).toBe(false)
  await page.getByRole('button', { name: 'Analyze request', exact: true }).click()
  await expect.poll(() => analyzed?.docs.length).toBe(1)
  expect(analyzed?.docs[0]).toMatchObject({
    name: 'Gmail message.eml · Multipart replacement',
    origin: 'parsed',
    text: 'Build an archive portal.',
  })
  expect(actions.filter(item => item.action === 'import').map(item => item.id)).toEqual(['one', 'failed', 'two', 'two', 'three', 'three'])
})
