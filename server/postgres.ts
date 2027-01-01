import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { isIP } from 'node:net'
import { Pool, type PoolClient } from 'pg'
import {
  AIStoreError, AIUnavailableError, QuotaExceededError, appendCookie, authCookieName,
  cookieValue, dayMs, guestCookieName, retryAfter,
  type AbuseController, type AbuseIdentity, type Reservation,
} from './abuse'
import type { RuntimeConfig } from './config'
import type { PostgresTarget } from './postgres-config'

// Transaction-scoped (safe through Neon's transaction pooler), never a session lock.
export const quotaLock = 731392710
export const schemaLock = 731392711
const leaseMs = 120_000 // Longer than the existing request/provider deadlines.
const schemaVersion = 1

export function postgresPool(target: PostgresTarget) {
  const pool = new Pool({
    host: target.host, port: target.port, user: target.user, password: target.password,
    database: target.database, ssl: target.tls ? { rejectUnauthorized: true } : false,
    enableChannelBinding: target.tls, max: 4, connectionTimeoutMillis: 8000,
    query_timeout: 8000, idleTimeoutMillis: 10_000, allowExitOnIdle: true,
  })
  // pg reports errors from idle sockets via an event; never log the connection details.
  pool.on('error', () => console.warn(JSON.stringify({ event: 'briefready_database_connection_unavailable' })))
  return pool
}

export async function postgresTransaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  let client: PoolClient | undefined
  let discard = false
  try {
    client = await pool.connect()
    await client.query('BEGIN')
    await client.query("SET LOCAL statement_timeout = '5s'")
    await client.query("SET LOCAL lock_timeout = '5s'")
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '10s'")
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    discard = !(error instanceof QuotaExceededError)
    if (client) {
      try { await client.query('ROLLBACK') } catch { discard = true }
    }
    if (error instanceof QuotaExceededError) throw error
    throw new AIStoreError()
  } finally {
    client?.release(discard)
  }
}

function derive(master: Buffer, purpose: string) {
  return createHmac('sha256', master).update('briefready-storage-v1\0' + purpose).digest()
}

async function databaseNow(client: PoolClient) {
  const result = await client.query("SELECT floor(extract(epoch from clock_timestamp()) * 1000)::bigint AS now")
  const value = Number(result.rows[0]?.now)
  if (!Number.isSafeInteger(value) || value <= 0) throw new AIStoreError()
  return value
}

export class PostgresAbuseProtection implements AbuseController {
  private readonly signingKey: Buffer
  private readonly vaultKey: Buffer
  private closed = false

  private constructor(private readonly config: RuntimeConfig, private readonly pool: Pool, master: Buffer) {
    this.signingKey = derive(master, 'session-signing')
    this.vaultKey = derive(master, 'vault-wrapping')
  }

  static async create(config: RuntimeConfig) {
    if (config.storage.kind !== 'postgres') throw new AIStoreError()
    const pool = postgresPool(config.storage.target)
    const master = Buffer.from(config.storage.masterKey, 'hex')
    try {
      // A missing migration, wrong encryption secret, or unavailable database prevents startup.
      // Only the key fingerprint is stored. A mismatch never rotates or replaces keys.
      const fingerprint = derive(master, 'key-identity').toString('hex')
      await postgresTransaction(pool, async client => {
        await client.query('SELECT pg_advisory_xact_lock($1)', [schemaLock])
        const { rows } = await client.query('SELECT schema_version, key_check FROM briefready.schema_meta WHERE singleton=true FOR UPDATE')
        if (rows.length !== 1 || rows[0].schema_version !== schemaVersion) throw new AIStoreError()
        if (rows[0].key_check === null) {
          // Only an empty, freshly migrated store may bind its first master key.
          const state = await client.query(`SELECT EXISTS (SELECT 1 FROM briefready.account_vault)
            OR EXISTS (SELECT 1 FROM briefready.auth_sessions)
            OR EXISTS (SELECT 1 FROM briefready.ai_usage)
            OR EXISTS (SELECT 1 FROM briefready.guest_ip_usage) AS occupied`)
          if (state.rows[0]?.occupied !== false) throw new AIStoreError()
          await client.query('UPDATE briefready.schema_meta SET key_check=$1 WHERE singleton=true', [fingerprint])
        } else if (rows[0].key_check !== fingerprint) {
          throw new AIStoreError()
        }
      })
      return new PostgresAbuseProtection(config, pool, master)
    } catch {
      await pool.end().catch(() => {})
      throw new AIStoreError()
    } finally {
      master.fill(0)
    }
  }

  private async transaction<T>(work: (client: PoolClient) => Promise<T>) {
    if (this.closed) throw new AIStoreError()
    return postgresTransaction(this.pool, work)
  }

  private sign(purpose: string, value: string) {
    return createHmac('sha256', this.signingKey).update(purpose + '\0' + value).digest('base64url')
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

  authenticatedCookie(value: string) {
    return this.cookie(authCookieName, value, this.config.ai.authSessionTtlSeconds)
  }

  clearAuthenticatedCookie() {
    return this.cookie(authCookieName, '', 0)
  }

  private ipKey(req: IncomingMessage) {
    const forwarded = req.headers['x-forwarded-for']
    // Only trusted proxy callers reach this in production, as in the SQLite driver.
    const candidate = this.config.production && typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : ''
    const address = isIP(candidate) ? candidate : req.socket?.remoteAddress || 'unknown'
    return this.sign('guest-ip', address.toLowerCase().replace(/^::ffff:/, ''))
  }

  async issueAuthenticatedSession(subject: string) {
    if (!subject || subject.length > 255) throw new AIStoreError()
    const id = randomBytes(32).toString('base64url')
    const key = this.sign('google-subject', subject)
    await this.transaction(async client => {
      const now = await databaseNow(client)
      await client.query('DELETE FROM briefready.auth_sessions WHERE expires <= $1', [now])
      await client.query('INSERT INTO briefready.auth_sessions(session_id,user_key,expires) VALUES($1,$2,$3)',
        [id, key, now + this.config.ai.authSessionTtlSeconds * 1000])
    })
    return this.signed('auth-session', id)
  }

  async revokeAuthenticatedSession(value: string | undefined) {
    const id = this.verify('auth-session', value)
    if (!id) return
    await this.transaction(async client => {
      await client.query('DELETE FROM briefready.auth_sessions WHERE session_id=$1', [id])
    })
  }

  async resolveIdentity(req: IncomingMessage, res: ServerResponse): Promise<AbuseIdentity> {
    const auth = cookieValue(req, authCookieName)
    if (auth) {
      const id = this.verify('auth-session', auth)
      if (id) {
        const session = await this.transaction(async client => {
          const { rows } = await client.query(`SELECT user_key FROM briefready.auth_sessions
            WHERE session_id=$1 AND expires > floor(extract(epoch from clock_timestamp()) * 1000)::bigint`, [id])
          return rows[0] as { user_key: string } | undefined
        })
        if (session) return { kind: 'authenticated', key: 'a:' + session.user_key, ipKey: this.ipKey(req) }
      }
      appendCookie(res, this.clearAuthenticatedCookie())
    }
    const guest = this.verify('guest-session', cookieValue(req, guestCookieName))
    if (guest) return { kind: 'guest', key: 'g:' + this.sign('guest-identity', guest), ipKey: this.ipKey(req) }
    const id = randomBytes(32).toString('base64url')
    appendCookie(res, this.cookie(guestCookieName, this.signed('guest-session', id), this.config.ai.guestCookieTtlSeconds))
    return { kind: 'guest', key: 'g:' + this.sign('guest-identity', id), ipKey: this.ipKey(req) }
  }

  async reserve(identity: AbuseIdentity): Promise<Reservation> {
    if (!this.config.ai.enabled) throw new AIUnavailableError()
    const guest = identity.kind === 'guest'
    const ai = this.config.ai
    const id = randomUUID()
    await this.transaction(async client => {
      // All quota check-and-insert transactions serialize across processes. Use
      // the database clock after acquiring the lock, not client-supplied time.
      await client.query('SELECT pg_advisory_xact_lock($1)', [quotaLock])
      const now = await databaseNow(client)
      await client.query("UPDATE briefready.ai_usage SET status='failed' WHERE status='pending' AND lease_expires <= $1", [now])
      await client.query('DELETE FROM briefready.ai_usage WHERE created_at <= $1', [now - dayMs])
      await client.query('DELETE FROM briefready.guest_ip_usage WHERE created_at <= $1', [now - 3_600_000])
      await client.query('DELETE FROM briefready.auth_sessions WHERE expires <= $1', [now])

      const { rows } = await client.query("SELECT count(*)::integer AS total FROM briefready.ai_usage WHERE status='pending'")
      if (rows[0].total >= ai.maxConcurrent) throw new QuotaExceededError(1)
      await this.checkLimit(client, identity.key, guest ? ai.guestPerMinute : ai.authPerMinute, 60_000, now)
      await this.checkLimit(client, identity.key, guest ? ai.guestPerHour : ai.authPerHour, 3_600_000, now)
      await this.checkLimit(client, identity.key, guest ? ai.guestDailyBudget : ai.authDailyBudget, dayMs, now)
      if (guest) await this.checkLimit(client, identity.ipKey, ai.guestIpPerHour, 3_600_000, now, true)
      await client.query("INSERT INTO briefready.ai_usage(id,identity_key,created_at,lease_expires,status) VALUES($1,$2,$3,$4,'pending')",
        [id, identity.key, now, now + leaseMs])
      if (guest) await client.query('INSERT INTO briefready.guest_ip_usage(ip_key,created_at) VALUES($1,$2)', [identity.ipKey, now])
    })
    return { key: identity.key, id }
  }

  private async checkLimit(client: PoolClient, key: string, limit: number, windowMs: number, now: number, ip = false) {
    // Only these internal fixed identifiers enter the query; user values are parameters.
    const table = ip ? 'briefready.guest_ip_usage' : 'briefready.ai_usage'
    const column = ip ? 'ip_key' : 'identity_key'
    const count = await client.query(`SELECT count(*)::integer AS total FROM ${table} WHERE ${column}=$1 AND created_at > $2`,
      [key, now - windowMs])
    if (count.rows[0].total < limit) return
    const result = await client.query(`SELECT created_at FROM ${table} WHERE ${column}=$1 AND created_at > $2
      ORDER BY created_at ${ip ? '' : ', id'} LIMIT 1 OFFSET $3`, [key, now - windowMs, count.rows[0].total - limit])
    if (!result.rows.length) throw new AIStoreError()
    throw new QuotaExceededError(retryAfter(Number(result.rows[0].created_at), windowMs, now))
  }

  async providerAttempt(reservation: Reservation, succeeded: boolean) {
    await this.transaction(async client => {
      const result = await client.query(`UPDATE briefready.ai_usage SET provider_attempts=provider_attempts+1,
        provider_succeeded=provider_succeeded+$1, provider_failed=provider_failed+$2
        WHERE id=$3 AND identity_key=$4 AND status='pending'`,
        [succeeded ? 1 : 0, succeeded ? 0 : 1, reservation.id, reservation.key])
      if (result.rowCount !== 1) throw new AIStoreError()
    })
  }

  async finish(reservation: Reservation, succeeded: boolean) {
    const usage = await this.transaction(async client => {
      const result = await client.query(`UPDATE briefready.ai_usage SET status=$1
        WHERE id=$2 AND identity_key=$3 AND status='pending'
        RETURNING provider_attempts,provider_succeeded,provider_failed`,
        [succeeded ? 'succeeded' : 'failed', reservation.id, reservation.key])
      if (result.rowCount !== 1) throw new AIStoreError()
      return result.rows[0]
    })
    console.info(JSON.stringify({ event: 'ai_usage',
      userType: reservation.key.startsWith('a:') ? 'authenticated' : 'guest',
      outcome: succeeded ? 'succeeded' : 'failed',
      providerAttempts: usage.provider_attempts, providerSucceeded: usage.provider_succeeded,
      providerFailed: usage.provider_failed }))
  }

  async accountVault(subject: string) {
    if (!subject || subject.length > 255) throw new AIStoreError()
    const id = createHash('sha256').update(subject).digest('hex')
    return this.transaction(async client => {
      // Random per-account keys, wrapped with a separate server-only key and
      // authenticated against the account identifier. Never overwrite an existing key.
      const nonce = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', this.vaultKey, nonce)
      cipher.setAAD(Buffer.from('briefready-account-v1:' + id))
      const candidate = randomBytes(32)
      const encrypted = Buffer.concat([cipher.update(candidate), cipher.final()])
      candidate.fill(0)
      const wrapped = Buffer.concat([nonce, cipher.getAuthTag(), encrypted])
      await client.query('INSERT INTO briefready.account_vault(account_id,wrapped_key) VALUES($1,$2) ON CONFLICT (account_id) DO NOTHING', [id, wrapped])
      const result = await client.query('SELECT wrapped_key FROM briefready.account_vault WHERE account_id=$1', [id])
      const value = result.rows[0]?.wrapped_key
      if (!Buffer.isBuffer(value) || value.length !== 60) throw new AIStoreError()
      const decipher = createDecipheriv('aes-256-gcm', this.vaultKey, value.subarray(0, 12))
      decipher.setAAD(Buffer.from('briefready-account-v1:' + id))
      decipher.setAuthTag(value.subarray(12, 28))
      const clear = Buffer.concat([decipher.update(value.subarray(28)), decipher.final()])
      try { return { id, key: clear.toString('base64') } } finally { clear.fill(0) }
    })
  }

  async close() {
    if (this.closed) return
    this.closed = true
    try { await this.pool.end() } finally { this.signingKey.fill(0); this.vaultKey.fill(0) }
  }
}
