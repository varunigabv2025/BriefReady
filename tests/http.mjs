import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { allocatePort, startServer, stopServer } from './server-process.mjs'

let existingListener
await new Promise(resolve => {
  const listener = createServer(socket => socket.end('existing development listener'))
  listener.once('error', () => resolve())
  listener.listen(5173, '127.0.0.1', () => { existingListener = listener; resolve() })
})

const port = await allocatePort()
assert.notEqual(port, 5173)
const origin = `http://127.0.0.1:${port}`
const temp = mkdtempSync(join(tmpdir(), 'briefready-http-'))
const env = {
  ...process.env,
  NODE_ENV: 'development',
  HOST: '127.0.0.1',
  PORT: String(port),
  GOOGLE_VAULT_DIR: join(temp, 'vault'),
  AI_USAGE_DIR: join(temp, 'ai-usage'),
}
delete env.GEMINI_API_KEY
delete env.GOOGLE_CLIENT_ID
delete env.GOOGLE_CLIENT_SECRET
delete env.GOOGLE_OAUTH_REDIRECT_URI
const child = await startServer({ port, env, timeoutMs: 15000 })

try {
async function post(path, body, status = 200, source = origin) {
  const response = await fetch(origin + '/api/' + path, {
    method: 'POST',
    headers: { Origin: source, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: crypto.randomUUID(), ...body }),
  })
  assert.equal(response.status, status, path)
  return response.json()
}
const file = { name: 'trial.txt', data: Buffer.from('We need a shop. No payments.').toString('base64') }
const docs = await post('ingest', file)
assert.equal(docs[0].text, 'We need a shop. No payments.')
const request = { docs, name: 'Test', consent: false, token: crypto.randomUUID() }
const session = await post('analyze', request)
assert.equal(session.versions.length, 1)
await post('analyze', request, 409)
await post('analyze', request, 403, 'https://example.org')
await post('analyze', { docs: [] }, 400)
assert.equal((await post('clarify', { session, reply: { text: 'Include payments.' } })).state, 'pending')
assert.ok((await post('acceptance', { session })).length)
assert.equal((await post('export', { session })).version, 'V1')
console.log('All five endpoints and duplicate, invalid and foreign-origin cases passed.')
const html = await fetch(origin)
assert.equal(html.headers.get('cache-control'), 'no-store')
assert.equal(html.headers.get('x-content-type-options'), 'nosniff')
assert.match(html.headers.get('content-security-policy'), /frame-ancestors 'none'/)
assert.doesNotMatch(await html.text(), /GEMINI_API_KEY|AIza[\w-]{35}/)
for (const path of ['/.env', '/package.json', '/server/provider.ts'])
  assert.equal((await fetch(origin + path)).status, 403)
await post('unknown', {}, 404)
await post('ingest', { name: 'fake.txt', data: 'bad base64' }, 400)
await post('ingest', { name: 'test.png', data: 'iVBORw0KGgo=' }, 400)
await post('analyze', { docs, name: 'x'.repeat(121) }, 400)
const altered = structuredClone(session)
altered.versions[0].items[0].e.end++
await post('export', { session: altered }, 400)
const large = await fetch(origin + '/api/ingest', {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ token: crypto.randomUUID(), data: 'x'.repeat(7000010) }),
})
assert.equal(large.status, 413)
console.log(
  'Security checks passed for headers, source disclosure, media consent, invalid path/base64, input limits and tampered citations.',
)
if (process.env.BRIEFREADY_TEST_NO_KEY === '1') {
  const fallback = await post('analyze', { docs, name: 'Missing provider key', consent: true })
  assert.match(fallback.mode, /configuration unavailable.*local rules/)
  const image = readFileSync(new URL('./fixtures/gemini/exclusion.png', import.meta.url))
  assert.deepEqual(
    await post('ingest', { name: 'exclusion.png', data: image.toString('base64'), consent: true }, 503),
    { error: 'Gemini configuration unavailable' },
  )
  console.log('Missing-key text fallback and media error are distinct and carry no provider details.')
}
for (const query of ['?utm_source=review', '?a=1&b=2', '?']) {
  const response = await fetch(origin + '/' + query)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /text\/html/)
  assert.equal(await response.text(), readFileSync('dist/index.html', 'utf8'))
}
assert.equal((await fetch(origin + '/.env?utm_source=test')).status, 403)
await post('export?utm_source=test', { session }, 404)
console.log('Root queries return the app. Private paths and API query variants stay blocked.')
const reminder = [{ ...docs[0], text: 'Event reminder. You are invited to our orientation. Please join at https://invite.example.invalid/room?token=FAKE_HTTP_ONLY.' }]
const rejection = await post('analyze', { docs: reminder, name: 'Synthetic event', consent: true }, 422)
assert.equal(rejection.code, 'NoProjectScope')
assert.match(rejection.error, /No project requirements found/)
assert.doesNotMatch(JSON.stringify(rejection), /FAKE_HTTP_ONLY|example\.invalid/)
const mixed = await post('analyze', { docs: [...reminder, {
  id: crypto.randomUUID(), name: 'Synthetic client request', origin: 'text',
  text: 'Build an archive portal. Link the help page to https://manual.example.invalid/help?token=FAKE_EXPORT_ONLY. Our budget is $500. Launch by July 12.',
}], name: 'Synthetic mixed project', consent: false })
const safeExport = await post('export', { session: mixed })
assert.equal(mixed.versions[0].items.length, 4)
assert.doesNotMatch(JSON.stringify(safeExport), /FAKE_(?:EXPORT|HTTP)_ONLY|example\.invalid/)
console.log('No-scope status, mixed-source extraction and export redaction passed.')
} finally {
  await stopServer(child, 5000)
  rmSync(temp, { recursive: true, force: true })
  if (existingListener) await new Promise(resolve => existingListener.close(resolve))
}
