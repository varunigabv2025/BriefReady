// Dedicated disposable loopback PostgreSQL integration suite.
// Never run against the deployed Neon project or production connection string.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { loadConfig } from '../server/config.ts'
import { postgresTarget } from '../server/postgres-config.ts'
import { PostgresAbuseProtection, postgresPool } from '../server/postgres.ts'
import { AIStoreError, AIUnavailableError, QuotaExceededError } from '../server/abuse.ts'
import { allocatePort, startServer, stopServer } from './server-process.mjs'

const testUrl = process.env.BRIEFREADY_TEST_DATABASE_URL
const target = postgresTarget(testUrl, false)
assert.ok(['127.0.0.1', 'localhost', '::1'].includes(target.host) && target.database === 'briefready_test',
  'The integration suite requires a dedicated loopback database named briefready_test')
const ops = postgresPool(target)
const masterKey = randomBytes(32).toString('hex')
const stores = []
let child
let ownsSchema = false
let checks = 0
const report = name => { checks++; console.log('PASS ' + name) }
const cfg = (overrides = {}) => loadConfig({
  BRIEFREADY_STORAGE: 'postgres', DATABASE_URL: testUrl, BRIEFREADY_STORAGE_KEY: masterKey,
  AI_AUTH_PER_MINUTE: '2', AI_AUTH_PER_HOUR: '3', AI_AUTH_DAILY_BUDGET: '4',
  AI_GUEST_PER_MINUTE: '2', AI_GUEST_PER_HOUR: '3', AI_GUEST_DAILY_BUDGET: '4',
  AI_GUEST_IP_PER_HOUR: '100', AI_MAX_CONCURRENT: '2', ...overrides,
})
async function store(overrides) {
  const value = await PostgresAbuseProtection.create(cfg(overrides))
  stores.push(value)
  return value
}
function response() {
  const headers = new Map()
  return { headers, res: { setHeader: (key, value) => headers.set(key,value), getHeader: key => headers.get(key) } }
}
function request(cookie = '', ip = '198.51.100.10') {
  return { headers: cookie ? { cookie } : {}, socket: { remoteAddress: ip } }
}
function cookiePair(responseState, name) {
  const header = responseState.headers.get('Set-Cookie')
  return (Array.isArray(header) ? header : [header]).find(x => x?.startsWith(name + '='))?.split(';',1)[0]
}
async function guest(store, ip) {
  const state = response()
  const identity = await store.resolveIdentity(request('',ip), state.res)
  const cookie = cookiePair(state,'briefready_ai_guest')
  assert.ok(cookie)
  return { identity, cookie }
}
async function auth(store, subject) {
  const token = await store.issueAuthenticatedSession(subject)
  const identity = await store.resolveIdentity(request('briefready_ai_auth=' + token), response().res)
  return { token, identity }
}
async function finish(store, identity) {
  const r = await store.reserve(identity)
  await store.finish(r, true)
  return r
}
async function denied(promise) {
  await assert.rejects(promise, err => err instanceof QuotaExceededError && err.retryAfter >= 1)
}

try {
  const initial = await ops.query("SELECT to_regnamespace('briefready') IS NULL AS empty")
  assert.equal(initial.rows[0].empty, true, 'Refusing to mutate an existing BriefReady schema')
  await assert.rejects(PostgresAbuseProtection.create(cfg()), AIStoreError)
  report('startup fails without migration')
  ownsSchema = true
  const migrationEnv = { ...process.env, NODE_ENV: 'development', BRIEFREADY_DATABASE_DIRECT_URL: testUrl }
  execFileSync(process.execPath, ['--import','tsx','server/migrate-postgres.ts'], { env: migrationEnv, stdio:'inherit' })
  execFileSync(process.execPath, ['--import','tsx','server/migrate-postgres.ts'], { env: migrationEnv, stdio:'inherit' })
  report('versioned migration succeeds and is idempotent')

  const [a,b] = await Promise.all([store(),store()])
  const [one,repeat] = await Promise.all([a.accountVault('fixture-account-one'),b.accountVault('fixture-account-one')])
  assert.deepEqual(one,repeat)
  const other = await b.accountVault('fixture-account-two')
  assert.notEqual(one.key, other.key)
  const raw = await ops.query('SELECT wrapped_key FROM briefready.account_vault WHERE account_id=$1',[one.id])
  const wrapped = raw.rows[0].wrapped_key
  assert.equal(wrapped.length,60)
  assert.equal(wrapped.includes(Buffer.from(one.key,'base64')),false)
  report('concurrent creation preserves a single wrapped, distinct per-account key')

  await ops.query('UPDATE briefready.account_vault SET wrapped_key=(SELECT wrapped_key FROM briefready.account_vault WHERE account_id=$2) WHERE account_id=$1',[one.id,other.id])
  await assert.rejects(a.accountVault('fixture-account-one'),AIStoreError)
  await ops.query('UPDATE briefready.account_vault SET wrapped_key=$2 WHERE account_id=$1',[one.id,wrapped])
  assert.deepEqual(await a.accountVault('fixture-account-one'),one)
  await assert.rejects(PostgresAbuseProtection.create(cfg({BRIEFREADY_STORAGE_KEY:randomBytes(32).toString('hex')})),AIStoreError)
  report('account-bound authenticated encryption detects copied keys; wrong master key fails closed')

  const g = await guest(a)
  assert.equal((await b.resolveIdentity(request(g.cookie),response().res)).key,g.identity.key)
  const [gName,gValue] = g.cookie.split('=')
  const [gId,gSig] = gValue.split('.')
  const altered = gSig[0] === 'A' ? 'B' : 'A'
  assert.notEqual((await b.resolveIdentity(request(gName+'='+gId+'.'+altered+gSig.slice(1)),response().res)).key,g.identity.key)
  const au = await auth(a,'fixture-subject')
  const au2 = await auth(b,'fixture-subject')
  assert.equal(au.identity.key,au2.identity.key)
  assert.notEqual(au.token,au2.token)
  assert.equal(au.identity.kind,'authenticated')
  assert.equal((await b.resolveIdentity(request('briefready_ai_auth='+au.token),response().res)).key,au.identity.key)
  await b.revokeAuthenticatedSession(au.token)
  assert.equal((await a.resolveIdentity(request('briefready_ai_auth='+au.token),response().res)).kind,'guest')
  await ops.query('UPDATE briefready.auth_sessions SET expires=0 WHERE session_id=$1',[au2.token.split('.')[0]])
  assert.equal((await b.resolveIdentity(request('briefready_ai_auth='+au2.token),response().res)).kind,'guest')
  report('signed guest cookies and verified-subject sessions survive cross-process reads; tampering, revocation and expiry enforced')

  // Two independent pools race six reservations for the same identity.
  const race = await Promise.allSettled(Array.from({length:6},(_,i)=>(i%2?a:b).reserve(g.identity)))
  const accepted = race.filter(x=>x.status==='fulfilled').map(x=>x.value)
  const rejected = race.filter(x=>x.status==='rejected')
  assert.equal(accepted.length,2)
  assert.equal(rejected.length,4)
  assert.ok(rejected.every(x=>x.reason instanceof QuotaExceededError))
  await a.providerAttempt(accepted[0],false)
  await b.providerAttempt(accepted[0],true)
  await a.finish(accepted[0],true)
  await b.finish(accepted[1],false)
  await denied(a.reserve(g.identity))
  const accounting = await ops.query('SELECT provider_attempts,provider_succeeded,provider_failed,status FROM briefready.ai_usage WHERE id=$1',[accepted[0].id])
  assert.deepEqual(accounting.rows[0],{provider_attempts:2,provider_succeeded:1,provider_failed:1,status:'succeeded'})
  report('atomic cross-pool reservation, failed-call accounting, provider retry accounting and minute limit')

  const [wideA,wideB] = await Promise.all([store({AI_MAX_CONCURRENT:'10'}),store({AI_MAX_CONCURRENT:'10'})])
  const sameSubject1 = await auth(wideA,'fixture-auth-race')
  const sameSubject2 = await auth(wideB,'fixture-auth-race')
  const authRace = await Promise.allSettled(Array.from({length:6},(_,i)=>
    i%2?wideA.reserve(sameSubject1.identity):wideB.reserve(sameSubject2.identity)))
  const authAccepted = authRace.filter(x=>x.status==='fulfilled').map(x=>x.value)
  assert.equal(authAccepted.length,2)
  assert.equal(authRace.filter(x=>x.status==='rejected' && x.reason instanceof QuotaExceededError).length,4)
  await Promise.all(authAccepted.map(r=>wideA.finish(r,true)))
  await denied(wideB.reserve(sameSubject2.identity))
  report('verified-subject quota races serialize even with concurrency ceiling above the requested rate')

  await ops.query("UPDATE briefready.ai_usage SET created_at=created_at-61000 WHERE identity_key=$1",[g.identity.key])
  await finish(b,g.identity) // third within hour
  await ops.query("UPDATE briefready.ai_usage SET created_at=created_at-61000 WHERE identity_key=$1",[g.identity.key])
  await denied(a.reserve(g.identity))
  await ops.query("UPDATE briefready.ai_usage SET created_at=created_at-3601000 WHERE identity_key=$1",[g.identity.key])
  await finish(a,g.identity) // fourth within 24 hours
  await ops.query("UPDATE briefready.ai_usage SET created_at=created_at-3601000 WHERE identity_key=$1",[g.identity.key])
  await denied(b.reserve(g.identity))
  report('independent rolling hour and day limits retain failed reservations')

  const limited = await store({ AI_GUEST_IP_PER_HOUR:'2', AI_GUEST_PER_MINUTE:'10' })
  const ipGuests = await Promise.all([guest(limited,'203.0.113.5'),guest(limited,'203.0.113.5'),guest(limited,'203.0.113.5')])
  await finish(limited,ipGuests[0].identity)
  await finish(limited,ipGuests[1].identity)
  await denied(limited.reserve(ipGuests[2].identity))
  report('changing guest cookies does not bypass shared IP fallback')

  const auths = await Promise.all(['fixture-concurrency-a','fixture-concurrency-b','fixture-concurrency-c'].map(s=>auth(a,s)))
  const first = await a.reserve(auths[0].identity)
  const second = await b.reserve(auths[1].identity)
  await denied(a.reserve(auths[2].identity))
  await ops.query('UPDATE briefready.ai_usage SET lease_expires=0 WHERE id=$1',[first.id])
  const recovered = await b.reserve(auths[2].identity)
  assert.equal((await ops.query('SELECT status FROM briefready.ai_usage WHERE id=$1',[first.id])).rows[0].status,'failed')
  await assert.rejects(a.finish(first,true),AIStoreError)
  await b.finish(second,true)
  await a.finish(recovered,true)
  report('global concurrent cap and conservative crash-lease recovery')

  const persisted = await auth(a,'fixture-restart-user')
  await a.close(); await b.close()
  const restarted = await store()
  assert.deepEqual(await restarted.accountVault('fixture-account-one'),one)
  assert.equal((await restarted.resolveIdentity(request(g.cookie),response().res)).key,g.identity.key)
  assert.equal((await restarted.resolveIdentity(request('briefready_ai_auth='+persisted.token),response().res)).key,persisted.identity.key)
  await denied(restarted.reserve(g.identity)) // day quota survives
  const off = await store({AI_ENABLED:'false'})
  await assert.rejects(off.reserve(auths[0].identity),AIUnavailableError)
  report('wrapped keys, signed sessions, usage and emergency disable survive store restart')

  // Exercise the actual API path against the same real DB, with no provider credentials.
  const port = await allocatePort()
  const origin = 'http://127.0.0.1:'+port
  const env = {...process.env, NODE_ENV:'development', HOST:'127.0.0.1', PORT:String(port),
    BRIEFREADY_FRONTEND_ORIGIN:origin, BRIEFREADY_BACKEND_ORIGIN:origin, BRIEFREADY_STORAGE:'postgres',
    DATABASE_URL:testUrl, BRIEFREADY_STORAGE_KEY:masterKey, AI_ENABLED:'true', AI_GUEST_PER_MINUTE:'1',
  }
  for (const name of ['GEMINI_API_KEY','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_OAUTH_REDIRECT_URI','RENDER']) delete env[name]
  const start = () => startServer({port,env,timeoutMs:20000})
  child = await start()
  const docs = [{id:randomUUID(), name:'Synthetic', origin:'text', text:'Build a website. No online payments.'}]
  async function analyze(consent,cookie='') {
    return fetch(origin+'/api/analyze',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
      body:JSON.stringify({token:randomUUID(),docs,name:'Synthetic',consent})})
  }
  const hit = await analyze(true)
  assert.equal(hit.status,200)
  assert.match((await hit.json()).mode,/configuration unavailable.*local rules/)
  const httpCookie = hit.headers.get('set-cookie').split(';')[0]
  await stopServer(child); child = await start()
  const quota = await analyze(true,httpCookie)
  assert.equal(quota.status,429)
  assert.ok(Number(quota.headers.get('retry-after'))>=1)
  assert.equal((await analyze(false,httpCookie)).status,200)
  report('actual HTTP API uses durable reservations through a server process restart')

  // Simulate unavailable schema without touching any real account or cloud database.
  await ops.query('ALTER TABLE briefready.ai_usage RENAME TO temporary_ai_usage')
  try {
    const broken = await analyze(true)
    assert.equal(broken.status,503)
    assert.equal((await broken.json()).error,'AI usage controls are unavailable. Try again later.')
    assert.equal((await analyze(false)).status,200)
  } finally { await ops.query('ALTER TABLE briefready.temporary_ai_usage RENAME TO ai_usage') }
  report('database failure blocks consented provider requests while local analysis stays usable')
  console.log('PostgreSQL integration: '+checks+'/'+checks+' scenario groups passed.')
} finally {
  await stopServer(child)
  for (const s of stores) await s.close()
  if (ownsSchema) await ops.query('DROP SCHEMA briefready CASCADE')
  await ops.end()
}
