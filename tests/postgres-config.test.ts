import { describe, expect, it } from 'vitest'
import { loadConfig, prepareVault } from '../server/config'
import { postgresTarget, storageConfig } from '../server/postgres-config'
import { AbuseProtection, AIStoreError } from '../server/abuse'
import { vault } from '../server/google'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

const syntheticKey = () => randomBytes(32).toString('hex')
const remote = 'postgresql://fixture:fixture@ep-example-pooler.example.invalid/db?sslmode=verify-full&channel_binding=require'
const config = () => ({
  NODE_ENV: 'production', BRIEFREADY_STORAGE: 'postgres', DATABASE_URL: remote,
  BRIEFREADY_STORAGE_KEY: syntheticKey(),
  BRIEFREADY_FRONTEND_ORIGIN: 'https://frontend.example.invalid',
  BRIEFREADY_BACKEND_ORIGIN: 'https://backend.example.invalid',
  BRIEFREADY_PROXY_SECRET: syntheticKey(), GOOGLE_CLIENT_ID: 'synthetic', GOOGLE_CLIENT_SECRET: 'synthetic', AI_ENABLED: 'false',
})

describe('hosted storage configuration', () => {
  it('retains local SQLite by default and selects explicit hosted PostgreSQL without disk directories', () => {
    expect(loadConfig({}).storage.kind).toBe('sqlite')
    const cfg = loadConfig(config())
    expect(cfg.storage.kind).toBe('postgres')
    expect(() => prepareVault(cfg)).not.toThrow()
    expect(() => new AbuseProtection(cfg)).toThrow(AIStoreError)
    expect(() => vault('synthetic-subject', cfg)).toThrow()
  })
  it('does not silently initialize a fresh local store on Render or with leftover DB credentials', () => {
    expect(() => storageConfig({ RENDER: 'true' }, true)).toThrow()
    expect(() => storageConfig({ DATABASE_URL: remote }, false)).toThrow()
    expect(() => storageConfig({ BRIEFREADY_STORAGE_KEY: syntheticKey() }, false)).toThrow()
    expect(() => storageConfig({ BRIEFREADY_STORAGE: 'unknown' }, false)).toThrow()
  })
  it.each([
    { DATABASE_URL: '' }, { BRIEFREADY_STORAGE_KEY: '' }, { BRIEFREADY_STORAGE_KEY: 'abcd' },
    { BRIEFREADY_STORAGE_KEY: '0'.repeat(64) }, { BRIEFREADY_STORAGE: 'sqlite' },
  ])('fails closed for incomplete PostgreSQL config', override => {
    expect(() => loadConfig({ ...config(), ...override })).toThrow()
  })
  it('parses encoded credentials and always enables certificate validation for remote endpoints', () => {
    const parsed = postgresTarget('postgresql://test%40id:synthetic%3Apassword@example.invalid:5433/db?sslmode=require', true)
    expect(parsed).toMatchObject({ user: 'test@id', password: 'synthetic:password', host: 'example.invalid', database: 'db', port: 5433, tls: true })
    expect(postgresTarget('postgresql://fixture:fixture@127.0.0.1/briefready_test?sslmode=disable', false).tls).toBe(false)
  })
  it.each([
    'http://fixture:fixture@example.invalid/db',
    'postgresql://fixture:fixture@example.invalid/db?sslmode=disable',
    'postgresql://fixture:fixture@127.0.0.1/db?sslmode=disable',
    'postgresql://fixture:fixture@example.invalid/db?sslmode=verify-ca',
    'postgresql://fixture:fixture@example.invalid/db?sslmode=verify-full&sslmode=disable',
    'postgresql://fixture:fixture@example.invalid/db?sslrootcert=/private/file',
    'postgresql://fixture:fixture@example.invalid/db?uselibpqcompat=true',
    'postgresql://fixture:fixture@example.invalid/db?host=other.invalid',
    'postgresql://fixture@example.invalid/db',
  ])('rejects unsafe or invalid production connection options', value => {
    expect(() => postgresTarget(value, true)).toThrow('Invalid DATABASE_URL')
  })
  it('requires free Render placement with no disk, no inline secrets, and opt-in PostgreSQL', () => {
    const yaml = readFileSync(new URL('../render.yaml', import.meta.url), 'utf8')
    expect(yaml).toMatch(/plan: free/)
    expect(yaml).not.toMatch(/maxShutdownDelaySeconds|plan: starter|^\s+disk:|\/var\/data/m)
    expect(yaml).toMatch(/key: BRIEFREADY_STORAGE\s+value: postgres/)
    expect(yaml).toMatch(/key: DATABASE_URL\s+sync: false/)
    expect(yaml).toMatch(/key: BRIEFREADY_STORAGE_KEY\s+sync: false/)
  })
})
