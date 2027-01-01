// Credential-free browser regression runner for CI and local reproduction.
// Tests use the built hosted proxy approximation and standalone HTML, not real hosting.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { allocatePort, startServer, stopServer } from '../tests/server-process.mjs'

const temp = mkdtempSync(join(tmpdir(), 'briefready-browser-'))
const env = {...process.env}
for (const name of ['GEMINI_API_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET',
  'GOOGLE_OAUTH_REDIRECT_URI', 'BRIEFREADY_PROXY_SECRET', 'OFFLINE', 'SHOTS', 'SEMANTIC_SHOTS']) delete env[name]
Object.assign(env, { NODE_ENV: 'development', HOST: '127.0.0.1', AI_ENABLED: 'true',
  GOOGLE_VAULT_DIR: join(temp, 'vault'), AI_USAGE_DIR: join(temp, 'usage') })

let backend, proxy
async function playwright(label, args, overrides = {}) {
  console.log('Running ' + label)
  const child = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...args, '--workers=1'],
    {env: {...env, ...overrides}, stdio: 'inherit'})
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', resolve)
  })
  if (code !== 0) throw Error(label + ' failed')
}
try {
  const backendPort = await allocatePort()
  const previewPort = await allocatePort()
  if (backendPort === previewPort) throw Error('Browser test ports overlap')
  const origin = 'http://127.0.0.1:' + previewPort
  Object.assign(env, { PORT: String(backendPort), BACKEND_PORT: String(backendPort), PREVIEW_PORT: String(previewPort),
    BRIEFREADY_FRONTEND_ORIGIN: origin, BRIEFREADY_BACKEND_ORIGIN: 'http://127.0.0.1:' + backendPort,
    BRIEFREADY_TEST_ORIGIN: origin })
  backend = await startServer({port: backendPort, env})
  proxy = spawn(process.execPath, ['scripts/hosted-preview.mjs'], {env, stdio: 'inherit'})
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (proxy.exitCode !== null) throw Error('Hosted preview exited')
    try {
      if ((await fetch(origin, {signal: AbortSignal.timeout(1000)})).ok) {
        ready = true
        break
      }
    } catch { /* Wait for startup. */ }
    await delay(100)
  }
  if (!ready) throw Error('Hosted preview failed to start')
  await playwright('hosted browser suite', ['tests/live.spec.ts'])
  await playwright('hosted production and analysis-status browser tests', ['--config', 'playwright.production.config.ts'])
  await stopServer(proxy)
  await stopServer(backend)
  await playwright('standalone browser suite', ['tests/live.spec.ts'], {
    OFFLINE: pathToFileURL(resolve('dist/index.html')).href,
  })
} finally {
  await stopServer(proxy)
  await stopServer(backend)
  rmSync(temp, {recursive: true, force: true})
}
