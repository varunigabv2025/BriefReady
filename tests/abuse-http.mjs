import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { allocatePort, startServer, stopServer } from './server-process.mjs'

const port = await allocatePort()
const origin = `http://127.0.0.1:${port}`
const temp = mkdtempSync(join(tmpdir(), 'briefready-abuse-http-'))
const env = { ...process.env }
for (const name of ['GEMINI_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI'])
  delete env[name]
Object.assign(env, {
  NODE_ENV: 'development',
  HOST: '127.0.0.1',
  PORT: String(port),
  BRIEFREADY_FRONTEND_ORIGIN: origin,
  BRIEFREADY_BACKEND_ORIGIN: origin,
  AI_USAGE_DIR: join(temp, 'usage'),
  AI_AUTH_PER_MINUTE: '5',
  AI_AUTH_PER_HOUR: '20',
  AI_AUTH_DAILY_BUDGET: '30',
  AI_GUEST_PER_MINUTE: '10',
  AI_GUEST_PER_HOUR: '1',
  AI_GUEST_DAILY_BUDGET: '2',
  AI_GUEST_IP_PER_HOUR: '100',
  AI_MAX_CONCURRENT: '1',
  MAX_REQUEST_BODY_BYTES: '2048',
  GEMINI_MAX_INPUT_BYTES: '1024',
})

const docs = [{
  id: randomUUID(),
  name: 'Synthetic request',
  origin: 'text',
  text: 'Build an archive portal. Our budget is $500.',
}]
let child
let logs = ''
function capture(process) {
  process.stdout?.on('data', chunk => { logs += chunk })
  process.stderr?.on('data', chunk => { logs += chunk })
}
async function post(body, cookie = '') {
  const headers = { Origin: origin, 'Content-Type': 'application/json' }
  if (cookie) headers.Cookie = cookie
  return await fetch(origin + '/api/analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify({ token: randomUUID(), ...body }),
  })
}
try {
  child = await startServer({ port, env, timeoutMs: 15000 })
  capture(child)
  const first = await post({ docs, name: 'Synthetic', consent: true, userId: 'client-id-one' })
  assert.equal(first.status, 200)
  const result = await first.json()
  assert.match(result.mode, /Gemini configuration unavailable.*local rules/)
  const guestCookie = first.headers.get('set-cookie')?.split(';', 1)[0]
  assert.match(guestCookie || '', /^briefready_ai_guest=/)
  assert.doesNotMatch(JSON.stringify(result), /client-id-one|synthetic-subject|session/i)
  assert.match(logs, /"event":"ai_usage".*"userType":"guest".*"outcome":"failed"/)
  assert.doesNotMatch(logs, /client-id-one|archive portal|GEMINI_API_KEY|synthetic-subject/)

  await stopServer(child, 5000)
  child = await startServer({ port, env, timeoutMs: 15000 })
  capture(child)
  const limited = await post(
    { docs, name: 'Synthetic', consent: true, userId: 'client-id-two' },
    guestCookie,
  )
  assert.equal(limited.status, 429)
  assert.match(limited.headers.get('retry-after') || '', /^\d+$/)
  const limitedBody = await limited.json()
  assert.deepEqual(limitedBody, { error: 'AI request limit reached. Try again later.' })
  assert.doesNotMatch(JSON.stringify(limitedBody), /client-id-two|session/i)

  const tooLargeForGemini = await post({
    docs: [{ ...docs[0], text: 'Build a site. ' + 'x'.repeat(1200) }],
    name: 'Large input',
    consent: true,
  }, guestCookie)
  assert.equal(tooLargeForGemini.status, 413)

  const oversized = await fetch(origin + '/api/analyze', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: randomUUID(), data: 'x'.repeat(3000) }),
  })
  assert.equal(oversized.status, 413)

  await stopServer(child, 5000)
  child = await startServer({ port, env: { ...env, AI_ENABLED: 'false' }, timeoutMs: 15000 })
  const disabled = await post({ docs, name: 'Synthetic', consent: true })
  assert.equal(disabled.status, 503)
  assert.deepEqual(await disabled.json(), { error: 'AI processing is temporarily disabled.' })
  const local = await post({ docs, name: 'Synthetic', consent: false })
  assert.equal(local.status, 200)
  assert.match((await local.json()).mode, /Local rules/)
  console.log('AI abuse HTTP checks passed: failed-call accounting, guest identity, restart-persistent quotas, 429 Retry-After, body/input limits, emergency disable and local fallback.')
} finally {
  await stopServer(child, 5000)
  rmSync(temp, { recursive: true, force: true })
}
