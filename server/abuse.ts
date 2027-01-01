import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import {
  accessSync,
  chmodSync,
  constants,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
  closeSync,
  unlinkSync,
} from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { isIP } from 'node:net'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import type { RuntimeConfig } from './config'

export const authCookieName = 'briefready_ai_auth'
export const guestCookieName = 'briefready_ai_guest'
export const dayMs = 24 * 60 * 60 * 1000

export type AbuseIdentity = { kind: 'authenticated' | 'guest'; key: string; ipKey: string }
export type Reservation = { key: string; id: string }

export class QuotaExceededError extends Error {
  constructor(readonly retryAfter: number) {
    super('AI request limit reached.')
    this.name = 'QuotaExceededError'
  }
}
export class AIUnavailableError extends Error {
  constructor() {
    super('AI processing is temporarily disabled.')
    this.name = 'AIUnavailableError'
  }
}
export class AIInputLimitError extends Error {
  constructor() {
    super('AI input exceeds the configured size limit.')
    this.name = 'AIInputLimitError'
  }
}
export class AIStoreError extends Error {
  constructor() {
    super('AI usage controls are unavailable.')
    this.name = 'AIStoreError'
  }
}

export function cookieValue(req: IncomingMessage, name: string) {
  return req.headers.cookie?.split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(name + '='))
    ?.slice(name.length + 1)
}
export function appendCookie(res: ServerResponse, value: string) {
  const existing = res.getHeader('Set-Cookie')
  if (existing === undefined) res.setHeader('Set-Cookie', value)
  else res.setHeader('Set-Cookie', [...(Array.isArray(existing) ? existing.map(String) : [String(existing)]), value])
}
export function retryAfter(at: number, windowMs: number, now: number) {
  return Math.max(1, Math.ceil((at + windowMs - now) / 1000))
}

// The local driver is synchronous; the hosted driver must await durable writes.
type Awaitable<T> = T | Promise<T>
export interface AbuseController {
  issueAuthenticatedSession(subject: string): Awaitable<string>
  authenticatedCookie(value: string): string
  clearAuthenticatedCookie(): string
  revokeAuthenticatedSession(value: string | undefined): Awaitable<void>
  resolveIdentity(req: IncomingMessage, res: ServerResponse): Awaitable<AbuseIdentity>
  reserve(identity: AbuseIdentity): Awaitable<Reservation>
  providerAttempt(reservation: Reservation, succeeded: boolean): Awaitable<void>
  finish(reservation: Reservation, succeeded: boolean): Awaitable<void>
  close(): Awaitable<void>
}

export class AbuseProtection implements AbuseController {
  private readonly databasePath: string
  private readonly secretPath: string
  private readonly lockPath: string
  private readonly lockValue: string
  private readonly secret: Buffer
  private db?: DatabaseSync
  private active = 0
  private healthy = true
  private closed = false

  constructor(private readonly config: RuntimeConfig) {
    if (config.storage.kind !== 'sqlite') throw new AIStoreError()
    let locked = false
    try {
      mkdirSync(config.usageDir, { recursive: true, mode: 0o700 })
      const directory = lstatSync(config.usageDir)
      if (!directory.isDirectory() ||
          (config.production && process.platform !== 'win32' && (directory.mode & 0o077) !== 0))
        throw new AIStoreError()
      accessSync(config.usageDir, constants.R_OK | constants.W_OK)
      this.databasePath = join(config.usageDir, 'usage.sqlite')
      this.secretPath = join(config.usageDir, 'cookie-secret')
      this.lockPath = join(config.usageDir, 'usage.lock')
      this.lockValue = process.pid + ':' + randomBytes(16).toString('hex')
      this.acquireLock()
      locked = true
      const databaseExists = existsSync(this.databasePath)
      const secretExists = existsSync(this.secretPath)
      if (databaseExists !== secretExists) throw new AIStoreError()
      if (databaseExists) {
        const stat = lstatSync(this.databasePath)
        if (!stat.isFile() ||
            (config.production && process.platform !== 'win32' && (stat.mode & 0o077) !== 0))
          throw new AIStoreError()
      }
      this.secret = this.loadSecret()
      this.db = new DatabaseSync(this.databasePath)
      if (!databaseExists) chmodSync(this.databasePath, 0o600)
      this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;')
      const version = Number(this.db.prepare('PRAGMA user_version').get()?.user_version)
      if (version === 0) this.createSchema()
      else if (version !== 1) throw new AIStoreError()
      this.transaction(() => {
        this.db!.prepare("UPDATE ai_usage SET status='failed' WHERE status='pending'").run()
        this.prune(Date.now())
      })
    } catch {
      this.healthy = false
      try { this.db?.close() } catch {}
      if (locked) {
        try { this.releaseLock() } catch {}
      }
      throw new AIStoreError()
    }
  }

  private createSchema() {
    this.db!.exec(`
      CREATE TABLE auth_sessions (
        session_id TEXT PRIMARY KEY,
        user_key TEXT NOT NULL,
        expires INTEGER NOT NULL
      );
      CREATE INDEX auth_sessions_expiry ON auth_sessions(expires);
      CREATE TABLE ai_usage (
        id TEXT PRIMARY KEY,
        identity_key TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('pending', 'succeeded', 'failed')),
        provider_attempts INTEGER NOT NULL DEFAULT 0,
        provider_succeeded INTEGER NOT NULL DEFAULT 0,
        provider_failed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX ai_usage_identity_time ON ai_usage(identity_key, created_at);
      CREATE TABLE guest_ip_usage (
        ip_key TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX guest_ip_usage_time ON guest_ip_usage(ip_key, created_at);
      PRAGMA user_version=1;
    `)
  }

  private acquireLock() {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const fd = openSync(this.lockPath, 'wx', 0o600)
        try {
          writeFileSync(fd, this.lockValue)
          fsyncSync(fd)
        } finally {
          closeSync(fd)
        }
        return
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        const current = readFileSync(this.lockPath, 'utf8')
        const pid = Number(current.split(':', 1)[0])
        if (!Number.isSafeInteger(pid) || pid < 1) throw new AIStoreError()
        try {
          process.kill(pid, 0)
          throw new AIStoreError()
        } catch (checkError) {
          if (checkError instanceof AIStoreError) throw checkError
          if ((checkError as NodeJS.ErrnoException).code !== 'ESRCH') throw new AIStoreError()
        }
        const stat = lstatSync(this.lockPath)
        if (!stat.isFile()) throw new AIStoreError()
        unlinkSync(this.lockPath)
      }
    }
    throw new AIStoreError()
  }

  private loadSecret() {
    try {
      const fd = openSync(this.secretPath, 'wx', 0o600)
      const secret = randomBytes(32)
      try {
        writeFileSync(fd, secret)
        fsyncSync(fd)
      } finally {
        closeSync(fd)
      }
      return secret
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      const secret = readFileSync(this.secretPath)
      const stat = lstatSync(this.secretPath)
      if (!stat.isFile() || secret.length !== 32 ||
          (this.config.production && process.platform !== 'win32' && (stat.mode & 0o077) !== 0))
        throw new AIStoreError()
      return secret
    }
  }

  private sign(purpose: string, value: string) {
    return createHmac('sha256', this.secret).update(purpose + '\0' + value).digest('base64url')
  }

  private verify(purpose: string, value: string | undefined) {
    if (!value) return undefined
    const [identifier, signature, extra] = value.split('.')
    if (extra !== undefined || !/^[A-Za-z0-9_-]{32,64}$/.test(identifier || '') ||
        !/^[A-Za-z0-9_-]{43}$/.test(signature || '')) return undefined
    const expected = Buffer.from(this.sign(purpose, identifier))
    const supplied = Buffer.from(signature)
    return expected.length === supplied.length && timingSafeEqual(expected, supplied) ? identifier : undefined
  }

  private signed(purpose: string, identifier: string) {
    return identifier + '.' + this.sign(purpose, identifier)
  }

  private cookie(name: string, value: string, maxAge: number) {
    return name + '=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + maxAge +
      (this.config.production ? '; Secure' : '')
  }

  issueAuthenticatedSession(subject: string) {
    if (!subject || subject.length > 255) throw new AIStoreError()
    const id = randomBytes(32).toString('base64url')
    const key = this.sign('google-subject', subject)
    this.transaction(() => {
      this.prune(Date.now())
      this.db!.prepare('INSERT INTO auth_sessions(session_id,user_key,expires) VALUES(?,?,?)')
        .run(id, key, Date.now() + this.config.ai.authSessionTtlSeconds * 1000)
    })
    return this.signed('auth-session', id)
  }

  authenticatedCookie(value: string) {
    return this.cookie(authCookieName, value, this.config.ai.authSessionTtlSeconds)
  }

  clearAuthenticatedCookie() {
    return this.cookie(authCookieName, '', 0)
  }

  revokeAuthenticatedSession(value: string | undefined) {
    const id = this.verify('auth-session', value)
    if (!id) return
    this.transaction(() => {
      this.db!.prepare('DELETE FROM auth_sessions WHERE session_id=?').run(id)
    })
  }

  resolveIdentity(req: IncomingMessage, res: ServerResponse): AbuseIdentity {
    const now = Date.now()
    const auth = cookieValue(req, authCookieName)
    let clearAuth = false
    if (auth) {
      const id = this.verify('auth-session', auth)
      const session = id
        ? this.read(() => this.db!.prepare('SELECT user_key,expires FROM auth_sessions WHERE session_id=?').get(id)) as
            { user_key: string; expires: number } | undefined
        : undefined
      if (session && session.expires > now)
        return { kind: 'authenticated', key: 'a:' + session.user_key, ipKey: this.ipKey(req) }
      if (id && session) {
        this.transaction(() => this.db!.prepare('DELETE FROM auth_sessions WHERE session_id=?').run(id))
      }
      clearAuth = true
    }

    const guest = this.verify('guest-session', cookieValue(req, guestCookieName))
    if (guest) {
      if (clearAuth) appendCookie(res, this.clearAuthenticatedCookie())
      return { kind: 'guest', key: 'g:' + this.sign('guest-identity', guest), ipKey: this.ipKey(req) }
    }

    const id = randomBytes(32).toString('base64url')
    appendCookie(res, this.cookie(guestCookieName, this.signed('guest-session', id), this.config.ai.guestCookieTtlSeconds))
    if (clearAuth) appendCookie(res, this.clearAuthenticatedCookie())
    return { kind: 'guest', key: 'g:' + this.sign('guest-identity', id), ipKey: this.ipKey(req) }
  }

  private ipKey(req: IncomingMessage) {
    const forwarded = req.headers['x-forwarded-for']
    // Production callers reach this only after trustedProxy succeeds; Vercel overwrites this header.
    const candidate = this.config.production && typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : ''
    const address = isIP(candidate)
      ? candidate
      : req.socket?.remoteAddress || 'unknown'
    return this.sign('guest-ip', address.toLowerCase().replace(/^::ffff:/, ''))
  }

  reserve(identity: AbuseIdentity, now = Date.now()): Reservation {
    this.ensureHealthy()
    if (!this.config.ai.enabled) throw new AIUnavailableError()
    if (this.active >= this.config.ai.maxConcurrent) throw new QuotaExceededError(1)
    const guest = identity.kind === 'guest'
    const minuteLimit = guest ? this.config.ai.guestPerMinute : this.config.ai.authPerMinute
    const hourLimit = guest ? this.config.ai.guestPerHour : this.config.ai.authPerHour
    const dailyLimit = guest ? this.config.ai.guestDailyBudget : this.config.ai.authDailyBudget
    const id = randomUUID()

    this.transaction(() => {
      this.prune(now)
      this.checkLimit(identity.key, minuteLimit, 60_000, now)
      this.checkLimit(identity.key, hourLimit, 3_600_000, now)
      this.checkLimit(identity.key, dailyLimit, dayMs, now)
      if (guest) {
        const count = Number(this.db!.prepare(
          'SELECT count(*) AS count FROM guest_ip_usage WHERE ip_key=? AND created_at>?',
        ).get(identity.ipKey, now - 3_600_000)?.count || 0)
        if (count >= this.config.ai.guestIpPerHour) {
          const row = this.db!.prepare(
            'SELECT created_at FROM guest_ip_usage WHERE ip_key=? AND created_at>? ORDER BY created_at LIMIT 1 OFFSET ?',
          ).get(identity.ipKey, now - 3_600_000, count - this.config.ai.guestIpPerHour) as
              { created_at: number } | undefined
          if (!row) throw new AIStoreError()
          throw new QuotaExceededError(retryAfter(row.created_at, 3_600_000, now))
        }
      }
      this.db!.prepare(
        'INSERT INTO ai_usage(id,identity_key,created_at,status) VALUES(?,?,?,?)',
      ).run(id, identity.key, now, 'pending')
      if (guest)
        this.db!.prepare('INSERT INTO guest_ip_usage(ip_key,created_at) VALUES(?,?)').run(identity.ipKey, now)
    })
    this.active++
    return { key: identity.key, id }
  }

  private checkLimit(identityKey: string, limit: number, windowMs: number, now: number) {
    const count = Number(this.db!.prepare(
      'SELECT count(*) AS count FROM ai_usage WHERE identity_key=? AND created_at>?',
    ).get(identityKey, now - windowMs)?.count || 0)
    if (count < limit) return
    const row = this.db!.prepare(
      'SELECT created_at FROM ai_usage WHERE identity_key=? AND created_at>? ORDER BY created_at,id LIMIT 1 OFFSET ?',
    ).get(identityKey, now - windowMs, count - limit) as { created_at: number } | undefined
    if (!row) throw new AIStoreError()
    throw new QuotaExceededError(retryAfter(row.created_at, windowMs, now))
  }

  providerAttempt(reservation: Reservation, succeeded: boolean) {
    this.transaction(() => {
      const result = this.db!.prepare(
        `UPDATE ai_usage SET provider_attempts=provider_attempts+1,
          provider_succeeded=provider_succeeded+?, provider_failed=provider_failed+?
         WHERE id=? AND identity_key=? AND status='pending'`,
      ).run(succeeded ? 1 : 0, succeeded ? 0 : 1, reservation.id, reservation.key)
      if (Number(result.changes) !== 1) throw new AIStoreError()
    })
  }

  finish(reservation: Reservation, succeeded: boolean) {
    let attempts = 0
    let providerSucceeded = 0
    let providerFailed = 0
    try {
      this.transaction(() => {
        const result = this.db!.prepare(
          `UPDATE ai_usage SET status=? WHERE id=? AND identity_key=? AND status='pending'`,
        ).run(succeeded ? 'succeeded' : 'failed', reservation.id, reservation.key)
        if (Number(result.changes) !== 1) throw new AIStoreError()
        const usage = this.db!.prepare(
          'SELECT provider_attempts,provider_succeeded,provider_failed FROM ai_usage WHERE id=?',
        ).get(reservation.id) as {
          provider_attempts: number
          provider_succeeded: number
          provider_failed: number
        } | undefined
        if (!usage) throw new AIStoreError()
        attempts = usage.provider_attempts
        providerSucceeded = usage.provider_succeeded
        providerFailed = usage.provider_failed
      })
    } finally {
      this.active = Math.max(0, this.active - 1)
    }
    console.info(JSON.stringify({
      event: 'ai_usage',
      userType: reservation.key.startsWith('a:') ? 'authenticated' : 'guest',
      outcome: succeeded ? 'succeeded' : 'failed',
      providerAttempts: attempts,
      providerSucceeded,
      providerFailed,
    }))
  }

  private prune(now: number) {
    this.db!.prepare('DELETE FROM ai_usage WHERE created_at<=?').run(now - dayMs)
    this.db!.prepare('DELETE FROM guest_ip_usage WHERE created_at<=?').run(now - 3_600_000)
    this.db!.prepare('DELETE FROM auth_sessions WHERE expires<=?').run(now)
  }

  private transaction<T>(work: () => T): T {
    this.ensureHealthy()
    try {
      this.db!.exec('BEGIN IMMEDIATE')
      const result = work()
      this.db!.exec('COMMIT')
      return result
    } catch (error) {
      try { this.db!.exec('ROLLBACK') } catch {}
      if (error instanceof QuotaExceededError) throw error
      this.healthy = false
      throw new AIStoreError()
    }
  }

  private read<T>(work: () => T): T {
    this.ensureHealthy()
    try {
      return work()
    } catch {
      this.healthy = false
      throw new AIStoreError()
    }
  }

  private ensureHealthy() {
    if (!this.healthy) throw new AIStoreError()
  }

  private releaseLock() {
    if (existsSync(this.lockPath) && readFileSync(this.lockPath, 'utf8') === this.lockValue)
      unlinkSync(this.lockPath)
  }

  close() {
    if (this.closed) return
    this.closed = true
    try {
      this.db?.close()
    } finally {
      this.db = undefined
      this.releaseLock()
    }
  }
}
