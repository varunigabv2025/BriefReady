import { timingSafeEqual } from 'node:crypto'
import { isAbsolute, resolve } from 'node:path'
import { mkdirSync, accessSync, constants, lstatSync } from 'node:fs'
import { storageConfig } from './postgres-config'

function integer(env: NodeJS.ProcessEnv, name: string, fallback: number, min: number, max: number) {
  const raw = env[name]
  if (raw === undefined) return fallback
  if (!/^\d+$/.test(raw)) throw Error('Invalid ' + name)
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value < min || value > max) throw Error('Invalid ' + name)
  return value
}

function enabled(env: NodeJS.ProcessEnv) {
  const value = env.AI_ENABLED
  if (value === undefined || value === 'true') return true
  if (value === 'false') return false
  throw Error('Invalid AI_ENABLED')
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production'
  const aiEnabled = enabled(env)
  const storage = storageConfig(env, production)
  const port = Number(env.PORT ?? '5173')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT')
  const host = env.HOST ?? (production ? '0.0.0.0' : '127.0.0.1')
  if (host !== (production ? '0.0.0.0' : '127.0.0.1')) throw Error('Invalid HOST for runtime mode')
  function origin(value: string | undefined, name: string, fallback: string) {
    if (!value && production) throw Error('Missing ' + name)
    let url: URL
    try { url = new URL(value || fallback) } catch { throw Error('Invalid ' + name) }
    if (url.origin !== (value || fallback) || (production ? url.protocol !== 'https:' : !['http:', 'https:'].includes(url.protocol)))
      throw Error('Invalid ' + name)
    return url.origin
  }
  const local = 'http://127.0.0.1:' + port
  const frontend = origin(env.BRIEFREADY_FRONTEND_ORIGIN, 'BRIEFREADY_FRONTEND_ORIGIN', local)
  const backend = origin(env.BRIEFREADY_BACKEND_ORIGIN, 'BRIEFREADY_BACKEND_ORIGIN', local)
  const proxySecret = env.BRIEFREADY_PROXY_SECRET ?? ''
  if (production && (!/^[A-Za-z0-9_-]{43,128}$/.test(proxySecret) || frontend === backend))
    throw Error('Invalid production proxy configuration')
  const redirect = env.GOOGLE_OAUTH_REDIRECT_URI || frontend + '/google/callback'
  if (redirect !== frontend + '/google/callback') throw Error('Invalid GOOGLE_OAUTH_REDIRECT_URI')
  if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET))
    throw Error('Google client configuration is incomplete')
  if (production && (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || (aiEnabled && !env.GEMINI_API_KEY?.trim())))
    throw Error('Missing production Google or Gemini configuration')
  if (env.GEMINI_MODEL && !/^(?:models\/)?gemini-[a-z0-9][a-z0-9.-]{0,89}$/i.test(env.GEMINI_MODEL.trim()))
    throw Error('Invalid GEMINI_MODEL')
  const vaultDir = env.GOOGLE_VAULT_DIR || 'private/google'
  if (production && storage.kind === 'sqlite' && (!env.GOOGLE_VAULT_DIR || !isAbsolute(vaultDir)))
    throw Error('Production GOOGLE_VAULT_DIR must be on an absolute persistent mount')
  const usageDir = env.AI_USAGE_DIR || 'private/ai-usage'
  if (production && storage.kind === 'sqlite' && (!env.AI_USAGE_DIR || !isAbsolute(usageDir) || resolve(usageDir) === resolve(vaultDir)))
    throw Error('Production AI_USAGE_DIR must be a separate absolute persistent directory')
  const ai = {
    enabled: aiEnabled,
    authPerMinute: integer(env, 'AI_AUTH_PER_MINUTE', 10, 1, 1000),
    authPerHour: integer(env, 'AI_AUTH_PER_HOUR', 60, 1, 10000),
    authDailyBudget: integer(env, 'AI_AUTH_DAILY_BUDGET', 120, 1, 100000),
    guestPerMinute: integer(env, 'AI_GUEST_PER_MINUTE', 2, 1, 1000),
    guestPerHour: integer(env, 'AI_GUEST_PER_HOUR', 10, 1, 10000),
    guestDailyBudget: integer(env, 'AI_GUEST_DAILY_BUDGET', 20, 1, 100000),
    guestIpPerHour: integer(env, 'AI_GUEST_IP_PER_HOUR', 1200, 1, 1000000),
    maxConcurrent: integer(env, 'AI_MAX_CONCURRENT', 4, 1, 1000),
    maxBodyBytes: integer(env, 'MAX_REQUEST_BODY_BYTES', 7000000, 1024, 20000000),
    maxInputBytes: integer(env, 'GEMINI_MAX_INPUT_BYTES', 5000000, 1024, 5000000),
    maxOutputTokens: integer(env, 'GEMINI_MAX_OUTPUT_TOKENS', 8192, 32, 8192),
    timeoutMs: integer(env, 'GEMINI_TIMEOUT_MS', 28000, 1000, 30000),
    authSessionTtlSeconds: integer(env, 'AI_AUTH_SESSION_TTL_SECONDS', 86400, 60, 2592000),
    guestCookieTtlSeconds: integer(env, 'AI_GUEST_COOKIE_TTL_SECONDS', 2592000, 3600, 31536000),
    httpPerMinute: integer(env, 'HTTP_REQUESTS_PER_MINUTE', 60, 1, 10000),
    httpMaxConcurrent: integer(env, 'HTTP_MAX_CONCURRENT', 8, 1, 1000),
  }
  return { production, port, host, frontend, backend, proxySecret, redirect, vaultDir, usageDir, storage, ai }
}
export type RuntimeConfig = ReturnType<typeof loadConfig>
export function prepareVault(config: RuntimeConfig) {
  if (!config.production || config.storage.kind === 'postgres') return
  // Require the configured directory's parent to exist.
  try { mkdirSync(config.vaultDir, { mode: 0o700 }) } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  const stat = lstatSync(config.vaultDir)
  if (!stat.isDirectory() || (process.platform !== 'win32' && (stat.mode & 0o077) !== 0))
    throw Error('Production vault must be a private directory')
  accessSync(config.vaultDir, constants.R_OK | constants.W_OK)
}
export function trustedProxy(config: RuntimeConfig, header: string | string[] | undefined) {
  if (!config.production) return true
  if (typeof header !== 'string') return false
  const left = Buffer.from(header), right = Buffer.from(config.proxySecret)
  return left.length === right.length && timingSafeEqual(left, right)
}
