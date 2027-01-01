import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { AbuseProtection, AIStoreError, AIUnavailableError, QuotaExceededError } from '../server/abuse'
import { loadConfig } from '../server/config'

const stores: AbuseProtection[] = []
const roots: string[] = []
function setup(overrides: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'briefready-abuse-'))
  roots.push(root)
  const config = loadConfig({
    NODE_ENV: 'production',
    PORT: '9100',
    BRIEFREADY_FRONTEND_ORIGIN: 'https://frontend.example.invalid',
    BRIEFREADY_BACKEND_ORIGIN: 'https://backend.example.invalid',
    BRIEFREADY_PROXY_SECRET: 'synthetic-only-'.padEnd(64, 'x'),
    GOOGLE_CLIENT_ID: 'synthetic-client',
    GOOGLE_CLIENT_SECRET: 'synthetic-secret',
    GEMINI_API_KEY: 'synthetic-not-used',
    GOOGLE_VAULT_DIR: join(root, 'vault'),
    AI_USAGE_DIR: join(root, 'usage'),
    ...overrides,
  })
  const abuse = new AbuseProtection(config)
  stores.push(abuse)
  return { root, config, abuse }
}

function response() {
  const headers = new Map<string, string | string[]>()
  const res = {
    setHeader: (name: string, value: string | string[]) => headers.set(name, value),
    getHeader: (name: string) => headers.get(name),
    end: () => undefined,
  } as unknown as ServerResponse
  return { res, headers }
}
function request(cookie = '', ip = '198.51.100.10') {
  return {
    url: '/api/analyze',
    headers: cookie ? { cookie } : {},
    socket: { remoteAddress: ip },
  } as unknown as IncomingMessage
}
function authIdentity(abuse: AbuseProtection, subject: string, ip = '198.51.100.10') {
  const token = abuse.issueAuthenticatedSession(subject)
  const responseState = response()
  const identity = abuse.resolveIdentity(request('briefready_ai_auth=' + token, ip), responseState.res)
  return { token, identity }
}
function cookiePair(value: string | string[] | undefined, name: string) {
  const lines = Array.isArray(value) ? value : value ? [value] : []
  const cookie = lines.find(line => line.startsWith(name + '='))
  if (!cookie) throw Error('Expected cookie was not set.')
  return cookie.split(';', 1)[0]
}

afterEach(() => {
  vi.restoreAllMocks()
  for (const store of stores.splice(0)) store.close()
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('AI abuse identities and persistent quotas', () => {
  it('creates signed HttpOnly guest identities and rotates tampered cookies', () => {
    const { abuse } = setup()
    const firstResponse = response()
    const first = abuse.resolveIdentity(request(), firstResponse.res)
    const pair = cookiePair(firstResponse.headers.get('Set-Cookie'), 'briefready_ai_guest')
    expect(first.kind).toBe('guest')
    expect(firstResponse.headers.get('Set-Cookie')).toMatch(/HttpOnly; SameSite=Lax; Path=\/; Max-Age=2592000; Secure/)
    expect(abuse.resolveIdentity(request(pair), response().res).key).toBe(first.key)

    const [name, value] = pair.split('=')
    const [id, signature] = value.split('.')
    const last = signature.endsWith('A') ? 'B' : 'A'
    const tampered = response()
    const replacement = abuse.resolveIdentity(request(`${name}=${id}.${signature.slice(0, -1)}${last}`), tampered.res)
    expect(replacement.key).not.toBe(first.key)
    expect(tampered.headers.get('Set-Cookie')).toMatch(/^briefready_ai_guest=/)
  })

  it('uses the verified Google subject across sessions and ignores client-chosen identities', () => {
    const { abuse } = setup()
    const first = authIdentity(abuse, 'verified-google-subject', '198.51.100.10')
    const second = authIdentity(abuse, 'verified-google-subject', '203.0.113.20')
    const other = authIdentity(abuse, 'different-google-subject')
    expect(first.identity.kind).toBe('authenticated')
    expect(first.identity.key).toBe(second.identity.key)
    expect(first.identity.key).not.toContain('verified-google-subject')
    expect(first.identity.key).not.toBe(other.identity.key)
  })

  it('enforces independent authenticated limits with Retry-After despite IP changes', () => {
    const { abuse } = setup({ AI_AUTH_PER_MINUTE: '1', AI_AUTH_PER_HOUR: '5' })
    const now = Date.now()
    const one = authIdentity(abuse, 'user-one', '198.51.100.10').identity
    const anotherSession = authIdentity(abuse, 'user-one', '203.0.113.20').identity
    const otherUser = authIdentity(abuse, 'user-two').identity
    const first = abuse.reserve(one, now)
    abuse.finish(first, true)
    expect(() => abuse.reserve(anotherSession, now + 1)).toThrow(QuotaExceededError)
    try {
      abuse.reserve(anotherSession, now + 1)
    } catch (error) {
      expect(error).toBeInstanceOf(QuotaExceededError)
      expect((error as QuotaExceededError).retryAfter).toBe(60)
    }
    const independent = abuse.reserve(otherUser, now + 1)
    abuse.finish(independent, true)
  })

  it('applies lower guest request and IP fallback limits than authenticated limits', () => {
    const { abuse } = setup({
      AI_GUEST_PER_MINUTE: '10',
      AI_GUEST_PER_HOUR: '1',
      AI_GUEST_DAILY_BUDGET: '2',
      AI_GUEST_IP_PER_HOUR: '2',
      AI_AUTH_PER_HOUR: '5',
    })
    const oneResponse = response()
    const one = abuse.resolveIdentity(request('', '198.51.100.50'), oneResponse.res)
    const oneCookie = cookiePair(oneResponse.headers.get('Set-Cookie'), 'briefready_ai_guest')
    const reservation = abuse.reserve(one)
    abuse.finish(reservation, true)
    expect(() => abuse.reserve(abuse.resolveIdentity(request(oneCookie), response().res))).toThrow(QuotaExceededError)

    const otherResponse = response()
    const other = abuse.resolveIdentity(request('', '203.0.113.50'), otherResponse.res)
    const guest = abuse.reserve(other)
    abuse.finish(guest, true)
    const auth = abuse.reserve(authIdentity(abuse, 'higher-quota-user').identity)
    abuse.finish(auth, true)
  })

  it('limits repeated guest-identity resets from one observed address', () => {
    const { abuse } = setup({
      AI_GUEST_PER_MINUTE: '10',
      AI_GUEST_PER_HOUR: '10',
      AI_GUEST_DAILY_BUDGET: '20',
      AI_GUEST_IP_PER_HOUR: '1',
    })
    const first = abuse.resolveIdentity(request('', '198.51.100.70'), response().res)
    const reservation = abuse.reserve(first)
    abuse.finish(reservation, true)
    const replacement = abuse.resolveIdentity(request('', '198.51.100.70'), response().res)
    expect(() => abuse.reserve(replacement)).toThrow(QuotaExceededError)
  })

  it('enforces hourly and daily budgets independently from the minute window', () => {
    const { abuse } = setup({
      AI_AUTH_PER_MINUTE: '10',
      AI_AUTH_PER_HOUR: '2',
      AI_AUTH_DAILY_BUDGET: '3',
    })
    const identity = authIdentity(abuse, 'hour-limited-user').identity
    const now = Date.now()
    for (let index = 0; index < 2; index++) {
      const reservation = abuse.reserve(identity, now + index)
      abuse.finish(reservation, true)
    }
    expect(() => abuse.reserve(identity, now + 3)).toThrow(QuotaExceededError)
    const error = (() => {
      try { abuse.reserve(identity, now + 3) } catch (cause) { return cause }
    })()
    expect(error).toBeInstanceOf(QuotaExceededError)
    expect((error as QuotaExceededError).retryAfter).toBe(3600)
  })

  it('enforces the rolling daily request budget', () => {
    const { abuse } = setup({
      AI_AUTH_PER_MINUTE: '10',
      AI_AUTH_PER_HOUR: '10',
      AI_AUTH_DAILY_BUDGET: '2',
    })
    const identity = authIdentity(abuse, 'daily-limited-user').identity
    const now = Date.now()
    for (let index = 0; index < 2; index++) {
      const reservation = abuse.reserve(identity, now + index)
      abuse.finish(reservation, true)
    }
    expect(() => abuse.reserve(identity, now + 3)).toThrow(QuotaExceededError)
    try {
      abuse.reserve(identity, now + 3)
    } catch (error) {
      expect((error as QuotaExceededError).retryAfter).toBe(86400)
    }
  })

  it('reserves global concurrency atomically and releases it after completion', () => {
    const { abuse } = setup({ AI_MAX_CONCURRENT: '1' })
    const firstIdentity = authIdentity(abuse, 'first-user').identity
    const secondIdentity = authIdentity(abuse, 'second-user').identity
    const first = abuse.reserve(firstIdentity)
    expect(() => abuse.reserve(secondIdentity)).toThrow(QuotaExceededError)
    abuse.finish(first, false)
    const next = abuse.reserve(secondIdentity)
    abuse.finish(next, true)
  })

  it('persists reservations, provider outcomes, and authenticated sessions across restarts', () => {
    const { root, config, abuse } = setup({ AI_AUTH_PER_MINUTE: '1', AI_AUTH_PER_HOUR: '5' })
    const { token, identity } = authIdentity(abuse, 'persisted-subject')
    const reservation = abuse.reserve(identity)
    abuse.providerAttempt(reservation, false)
    abuse.providerAttempt(reservation, true)
    abuse.finish(reservation, true)
    abuse.close()

    const restored = new AbuseProtection(config)
    stores.push(restored)
    const restoredIdentity = restored.resolveIdentity(
      request('briefready_ai_auth=' + token),
      response().res,
    )
    expect(restoredIdentity.key).toBe(identity.key)
    expect(() => restored.reserve(restoredIdentity)).toThrow(QuotaExceededError)
    const database = new DatabaseSync(join(root, 'usage', 'usage.sqlite'))
    const state = JSON.stringify({
      sessions: database.prepare('SELECT * FROM auth_sessions').all(),
      usage: database.prepare('SELECT * FROM ai_usage').all(),
      ips: database.prepare('SELECT * FROM guest_ip_usage').all(),
    })
    database.close()
    expect(state).toContain('"provider_attempts":2')
    expect(state).toContain('"provider_succeeded":1')
    expect(state).toContain('"provider_failed":1')
    expect(state).not.toContain('persisted-subject')
    expect(state).not.toContain('198.51.100.10')
  })

  it('fails closed on a duplicate store process and on disabled AI', () => {
    const { config, abuse } = setup({ AI_ENABLED: 'false' })
    expect(() => new AbuseProtection(config)).toThrow(AIStoreError)
    const identity = authIdentity(abuse, 'disabled-user').identity
    expect(() => abuse.reserve(identity)).toThrow(AIUnavailableError)
  })

  it('fails closed when the persistent signing secret is missing', () => {
    const { config, abuse } = setup()
    abuse.close()
    unlinkSync(join(config.usageDir, 'cookie-secret'))
    expect(() => new AbuseProtection(config)).toThrow(AIStoreError)
  })

  it('fails closed when the persistent SQLite database is corrupt', () => {
    const { config, abuse } = setup()
    abuse.close()
    writeFileSync(join(config.usageDir, 'usage.sqlite'), 'not a sqlite database')
    expect(() => new AbuseProtection(config)).toThrow(AIStoreError)
  })
})
