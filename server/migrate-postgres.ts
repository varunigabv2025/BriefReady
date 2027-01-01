import { readFileSync } from 'node:fs'
import { postgresTarget } from './postgres-config'
import { postgresPool, postgresTransaction, schemaLock } from './postgres'

// Requires a separate direct connection string. Do not run against a database
// containing a different app or a live installation without a reviewed backup.
async function migrate() {
  const target = postgresTarget(process.env.BRIEFREADY_DATABASE_DIRECT_URL, process.env.NODE_ENV === 'production')
  if (target.host.includes('-pooler.')) throw Error('Migration requires the direct connection URL')
  const pool = postgresPool(target)
  try {
    await postgresTransaction(pool, async client => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [schemaLock])
      await client.query(readFileSync(new URL('./migrations/001-postgres.sql', import.meta.url), 'utf8'))
      const { rows } = await client.query('SELECT schema_version FROM briefready.schema_meta WHERE singleton=true')
      if (rows.length !== 1 || rows[0].schema_version !== 1) throw Error('Unsupported schema version')
    })
    console.log('BriefReady PostgreSQL schema version 1 verified.')
  } finally { await pool.end() }
}
migrate().catch(() => {
  // Driver errors can contain connection details. Keep the terminal output sanitized.
  console.error('BriefReady migration failed. Check the direct URL, permissions and schema version.')
  process.exitCode = 1
})
