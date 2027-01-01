import { spawn } from 'node:child_process'
import { createServer as createNetServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

export async function allocatePort() {
  const reservation = createNetServer()
  await new Promise((resolve, reject) => {
    reservation.once('error', reject)
    reservation.listen(0, '127.0.0.1', resolve)
  })
  const address = reservation.address()
  if (!address || typeof address === 'string') {
    reservation.close()
    throw Error('Could not allocate a test port.')
  }
  await new Promise((resolve, reject) => {
    reservation.close(error => error ? reject(error) : resolve())
  })
  return address.port
}

export async function startServer({
  port,
  env,
  args = ['--import', 'tsx', 'server/index.ts'],
  timeoutMs = 15000,
}) {
  const child = spawn(process.execPath, args, {
    cwd: process.cwd(),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let stdout = ''
  let stderr = ''
  child.stdout?.on('data', chunk => { stdout += chunk })
  child.stderr?.on('data', chunk => { stderr += chunk })

  const started = Date.now()
  try {
    while (Date.now() - started < timeoutMs) {
      if (child.exitCode !== null) {
        throw Error(`Test server exited during startup (${child.exitCode}).\n${stdout}${stderr}`)
      }
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 1000)
        try {
          const response = await fetch(`http://127.0.0.1:${port}/healthz`, {
            signal: controller.signal,
          })
          if (response.ok) return child
        } catch {
          // The process is still starting.
        } finally {
          clearTimeout(timer)
        }
      } catch {
        // Continue waiting for startup.
      }
      await delay(100)
    }
  } catch (error) {
    await stopServer(child)
    throw error
  }
  await stopServer(child)
  throw Error(`Test server startup timed out.\n${stdout}${stderr}`)
}

export async function stopServer(child, timeoutMs = 5000) {
  if (!child || child.exitCode !== null) return
  const exited = new Promise(resolve => child.once('exit', resolve))
  child.kill('SIGTERM')
  try {
    await Promise.race([
      exited,
      delay(timeoutMs).then(() => { throw Error('shutdown timeout') }),
    ])
  } catch {
    if (child.exitCode === null) child.kill(process.platform === 'win32' ? 'SIGKILL' : 'SIGTERM')
  }
  if (child.exitCode === null) {
    await Promise.race([exited, delay(1000)])
  }
}
