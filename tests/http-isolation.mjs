import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

async function runConcurrent(script) {
  const child = spawn(process.execPath, ['--import', 'tsx', script], {
    cwd: process.cwd(),
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout?.on('data', chunk => { output += chunk })
  child.stderr?.on('data', chunk => { output += chunk })
  const exit = new Promise(resolve => child.once('exit', resolve))
  try {
    await Promise.race([
      exit,
      delay(90000).then(() => { throw Error(`Concurrent test timed out:\n${output}`) }),
    ])
  } catch (error) {
    child.kill('SIGTERM')
    throw error
  }
  return { code: child.exitCode, output }
}

const [one, two] = await Promise.all([
  runConcurrent('tests/production-http.mjs'),
  runConcurrent('tests/production-http.mjs'),
])
assert.equal(one.code, 0, one.output)
assert.equal(two.code, 0, two.output)

const startup = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: 'invalid',
  },
  stdio: 'ignore',
})
const startupExit = new Promise(resolve => startup.once('exit', resolve))
const code = await Promise.race([
  startupExit,
  delay(5000).then(() => null),
])
if (code === null) {
  startup.kill('SIGTERM')
  throw Error('Invalid production startup did not terminate within 5 seconds.')
}
assert.notEqual(code, 0)
console.log('HTTP isolation checks passed: concurrent production instances, dynamic ports and startup failure cleanup.')
