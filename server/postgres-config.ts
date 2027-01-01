// Parse the connection URL without permitting connection-string options to override
// TLS or load local certificate files. The configured endpoint is server-only.
export type PostgresTarget = {
  host: string
  port: number
  user: string
  password: string
  database: string
  tls: boolean
}

export function postgresTarget(value: string | undefined, production: boolean): PostgresTarget {
  try {
    if (!value) throw Error()
    const url = new URL(value)
    const host = url.hostname.replace(/^\[|\]$/g, '')
    const port = Number(url.port || 5432)
    const user = decodeURIComponent(url.username)
    const password = decodeURIComponent(url.password)
    const database = decodeURIComponent(url.pathname.slice(1))
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !host || !user || !password ||
        !database || database.includes('/') || url.hash || !Number.isInteger(port) || port < 1 || port > 65535 ||
        [host, user, password, database].some(part => part.includes('\0'))) throw Error()
    for (const key of url.searchParams.keys()) {
      if (!['sslmode', 'channel_binding'].includes(key) || url.searchParams.getAll(key).length !== 1) throw Error()
    }
    const sslmode = url.searchParams.get('sslmode') || 'verify-full'
    const tls = sslmode !== 'disable'
    if (tls && !['require', 'verify-full'].includes(sslmode)) throw Error()
    if (!tls && (production || !['localhost', '127.0.0.1', '::1'].includes(host))) throw Error()
    const binding = url.searchParams.get('channel_binding')
    if (binding !== null && (binding !== 'require' || !tls)) throw Error()
    return { host, port, user, password, database, tls }
  } catch {
    throw Error('Invalid DATABASE_URL: use a PostgreSQL connection with certificate verification')
  }
}

export type StorageConfig = { kind: 'sqlite' } | {
  kind: 'postgres'
  target: PostgresTarget
  masterKey: string
}

export function storageConfig(env: NodeJS.ProcessEnv, production: boolean): StorageConfig {
  const mode = env.BRIEFREADY_STORAGE || 'sqlite'
  if (mode === 'sqlite') {
    // Do not turn a misconfigured cloud service into a fresh, unmetered file store.
    if (env.DATABASE_URL || env.BRIEFREADY_STORAGE_KEY || env.RENDER === 'true')
      throw Error('Set BRIEFREADY_STORAGE=postgres for the hosted database configuration')
    return { kind: 'sqlite' }
  }
  if (mode !== 'postgres') throw Error('Invalid BRIEFREADY_STORAGE')
  const target = postgresTarget(env.DATABASE_URL, production)
  const masterKey = env.BRIEFREADY_STORAGE_KEY || ''
  if (!/^[a-f0-9]{64}$/i.test(masterKey) || /^0{64}$/.test(masterKey))
    throw Error('BRIEFREADY_STORAGE_KEY must be a private, stable 32-byte random hex key')
  return { kind: 'postgres', target, masterKey }
}
