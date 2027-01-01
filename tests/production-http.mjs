import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { allocatePort, startServer, stopServer } from './server-process.mjs'
const port = await allocatePort()
const origin = 'https://frontend.example.invalid'
const base = 'http://127.0.0.1:' + port
const proxy = randomBytes(32).toString('hex')
const temp = mkdtempSync(join(tmpdir(), 'briefready-prod-'))
const env = {...process.env, NODE_ENV:'production',HOST:'0.0.0.0',PORT:String(port), BRIEFREADY_FRONTEND_ORIGIN:origin, BRIEFREADY_BACKEND_ORIGIN:'https://backend.example.invalid', BRIEFREADY_PROXY_SECRET:proxy, GOOGLE_VAULT_DIR:join(temp,'vault'), AI_USAGE_DIR:join(temp,'ai-usage'), GOOGLE_OAUTH_REDIRECT_URI:origin+'/google/callback', GOOGLE_CLIENT_ID:'synthetic', GOOGLE_CLIENT_SECRET:'synthetic', GEMINI_API_KEY:'synthetic-not-a-key'}
let child
async function start(){ child = await startServer({port, env, timeoutMs:15000}) }
async function stop(){ await stopServer(child,5000); assert.ok(child?.exitCode===0 || child?.exitCode===null, 'Production test server exited unexpectedly') }
async function post(path,body,status,headers={}){
  const response=await fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','x-briefready-proxy':proxy,...headers},body:JSON.stringify({token:randomUUID(),...body})})
  assert.equal(response.status,status,path)
  assert.equal(response.headers.get('access-control-allow-origin'),null)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.equal(response.headers.get('strict-transport-security'),'max-age=31536000')
  return response
}
try {
  await start()
  await post('/api/analyze',{},403,{'x-briefready-proxy':'untrusted'})
  await post('/api/analyze',{},403,{Origin:'https://evil.invalid'})
  await post('/api/analyze',{},403,{Origin:'null'})
  assert.equal((await fetch(base+'/.env')).status,403)
  assert.equal((await fetch(base+'/api/analyze',{method:'OPTIONS'})).status,403)
  const login=await post('/api/google',{action:'login'},200)
  const url=new URL((await login.json()).url)
  assert.equal(url.searchParams.get('redirect_uri'),origin+'/google/callback')
  const cookie=login.headers.get('set-cookie')
  assert.match(cookie,/HttpOnly; SameSite=Lax; Path=\/google\/callback; Max-Age=300; Secure/)
  const state=url.searchParams.get('state')
  const callback=base+'/google/callback?state='+state+'&error=access_denied'
  assert.equal((await fetch(callback)).status,403)
  const canceled=await fetch(callback,{headers:{'x-briefready-proxy':proxy,Cookie:cookie.split(';')[0]}})
  assert.equal(canceled.status,200)
  assert.match(canceled.headers.get('content-security-policy'),/nonce-/)
  assert.match(canceled.headers.get('set-cookie'),/Max-Age=0/)
  assert.match(await canceled.text(),/Google could not verify access/)
  const docs=[{id:randomUUID(),name:'Synthetic',origin:'text',text:'Build a website. Our budget is $500.'}]
  const good=await post('/api/analyze',{docs,name:'Synthetic',consent:false},200)
  assert.match((await good.json()).mode,/Local rules/)
  await post('/api/ingest',{name:'bad.png',data:Buffer.from('not an image').toString('base64'),consent:true},400)
  await post('/api/ingest',{name:'large.txt',data:'x'.repeat(7000000)},413)
  const pending=await post('/api/google',{action:'mail'},200)
  const pendingUrl=new URL((await pending.json()).url)
  const pendingCookie=pending.headers.get('set-cookie').split(';')[0]
  await stop(); await start()
  const restarted=await fetch(base+'/google/callback?state='+pendingUrl.searchParams.get('state')+'&error=access_denied',{headers:{'x-briefready-proxy':proxy,Cookie:pendingCookie}})
  assert.match(await restarted.text(),/authorization could not finish/)
  await post('/api/google',{action:'search',handle:'expired'},401)
  console.log('Production HTTP checks passed: health, proxy, origin, headers, OAuth callback, cookie, local analysis, upload limits, restart and recovery.')
} finally { await stop(); rmSync(temp,{recursive:true,force:true}) }
