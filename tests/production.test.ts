import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadConfig, prepareVault, trustedProxy } from '../server/config'
import { AbuseProtection } from '../server/abuse'
import { normalizeEmailText } from '../src/core/documentImport'
const mocks = vi.hoisted(() => ({
  getToken: vi.fn(), verifyIdToken: vi.fn(),
}))
vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    generateCodeVerifierAsync = async () => ({ codeVerifier: 'synthetic-verifier', codeChallenge: 'synthetic-challenge' })
    generateAuthUrl = (options: { state: string; scope: string[] }) => 'https://accounts.google.com/?' + new URLSearchParams({ state: options.state, scope: options.scope.join(' ') })
    getToken = mocks.getToken
    verifyIdToken = mocks.verifyIdToken
  },
}))
import { callback, google, vault, GMAIL_SESSION_CURRENT_MAX_MS, GMAIL_SESSION_INTENDED_MAX_MS } from '../server/google'
const env = {
  NODE_ENV: 'production', PORT: '9100',
  BRIEFREADY_FRONTEND_ORIGIN: 'https://frontend.example.invalid',
  BRIEFREADY_BACKEND_ORIGIN: 'https://backend.example.invalid',
  BRIEFREADY_PROXY_SECRET: 'synthetic-only-'.padEnd(64, 'x'),
  AI_USAGE_DIR: join(tmpdir(), 'briefready-unused-ai'),
  GOOGLE_CLIENT_ID: 'synthetic-client', GOOGLE_CLIENT_SECRET: 'synthetic-only',
  GEMINI_API_KEY: 'synthetic-not-a-key',
}
const local = () => loadConfig({})
function config(usageDir = join(tmpdir(), 'briefready-unused-ai')) {
  return loadConfig({
    ...env,
    GOOGLE_VAULT_DIR: join(tmpdir(), 'briefready-unused-vault'),
    AI_USAGE_DIR: usageDir,
  })
}
describe('production environment', () => {
  it('defaults to a local-only listener with existing redirect', () => {
    expect(local()).toMatchObject({ host:'127.0.0.1', port:5173, redirect:'http://127.0.0.1:5173/google/callback' })
  })
  it('requires secure production origins and binds Render PORT', () => {
    expect(config()).toMatchObject({ host:'0.0.0.0',port:9100,redirect:env.BRIEFREADY_FRONTEND_ORIGIN+'/google/callback' })
    expect(config().ai).toMatchObject({
      enabled: true,
      authPerMinute: 10,
      authPerHour: 60,
      authDailyBudget: 120,
      guestPerMinute: 2,
      guestPerHour: 10,
      guestDailyBudget: 20,
      maxConcurrent: 4,
      maxBodyBytes: 7000000,
      maxInputBytes: 5000000,
      maxOutputTokens: 8192,
      timeoutMs: 28000,
    })
    expect(() => loadConfig({NODE_ENV:'production'})).toThrow()
    expect(() => loadConfig({...env, BRIEFREADY_FRONTEND_ORIGIN:'http://front.invalid', GOOGLE_VAULT_DIR:'/tmp/vault'})).toThrow()
    expect(() => loadConfig({...env, GOOGLE_VAULT_DIR:'private/google'})).toThrow()
  })
  it('fails closed on invalid OAuth redirect, model and proxy', () => {
    const base = {...env, GOOGLE_VAULT_DIR:'/tmp/vault', AI_USAGE_DIR:'/tmp/usage'}
    for (const override of [
      {GOOGLE_OAUTH_REDIRECT_URI:'https://evil.invalid/google/callback'},
      {GEMINI_MODEL:'invalid'},
      {BRIEFREADY_PROXY_SECRET:'short'},
      {PORT:'NaN'},
      {GOOGLE_CLIENT_SECRET:''},
      {AI_ENABLED:'yes'},
      {AI_AUTH_PER_MINUTE:'0'},
      {AI_MAX_CONCURRENT:'many'},
      {AI_USAGE_DIR:'/tmp/vault'},
    ])
      expect(() => loadConfig({...base,...override})).toThrow()
    const emergency: NodeJS.ProcessEnv = { ...base, AI_ENABLED: 'false' }
    delete emergency.GEMINI_API_KEY
    expect(loadConfig(emergency).ai.enabled).toBe(false)
    expect(trustedProxy(config(), env.BRIEFREADY_PROXY_SECRET)).toBe(true)
    expect(trustedProxy(config(), 'incorrect')).toBe(false)
    expect(trustedProxy(config(), undefined)).toBe(false)
  })
  it('uses a stable vault key across reads and separates people', () => {
    const root = mkdtempSync(join(tmpdir(), 'br-vault-'))
    try {
      const cfg = loadConfig({...env, GOOGLE_VAULT_DIR:join(root,'vault'), AI_USAGE_DIR:join(root,'usage')})
      prepareVault(cfg)
      const one = vault('synthetic-person-a',cfg)
      expect(vault('synthetic-person-a',cfg)).toEqual(one)
      expect(vault('synthetic-person-b',cfg).key).not.toBe(one.key)
      if (process.platform !== 'win32') expect(statSync(join(cfg.vaultDir,one.id+'.key')).mode & 0o777).toBe(0o600)
    } finally { rmSync(root,{recursive:true,force:true}) }
  })
})
function response() {
  const headers = new Map<string, string | string[]>()
  let html = ''
  const res = {
    setHeader: (key: string, value: string|string[]) => headers.set(key,value),
    getHeader: (key: string) => headers.get(key),
    end: (s:string) => { html=s },
  } as unknown as ServerResponse
  return {res, headers, html:()=>html}
}
function request(url: string, cookie = '') { return {url,headers:{cookie}} as IncomingMessage }
async function action(body: Record<string,unknown>, cookie='') {
  const out = response()
  let status=200, value: unknown
  await google(body,request('/api/google',cookie),out.res,(v,s=200)=>{value=v;status=s},config())
  return {...out,status,value}
}
async function start() {
  const result = await action({action:'mail'})
  const state = new URL((result.value as {url:string}).url).searchParams.get('state')!
  return {state,cookie:'briefready_state='+state, result}
}
async function finish() {
  const {state,cookie} = await start()
  const out = response()
  await callback(request('/google/callback?state='+state+'&code=synthetic',cookie),out.res,config())
  const handle = /"handle":"([^"]+)"/.exec(out.html())![1]
  const mailCookie = (out.headers.get('Set-Cookie') as string[])[1]
  const mail = mailCookie.split(';')[0]
  return {handle,mail,mailCookie,callbackHtml:out.html()}
}
describe('synthetic Gmail OAuth and session security', () => {
  beforeEach(() => {
    vi.stubEnv('GOOGLE_CLIENT_ID','synthetic-client')
    vi.stubEnv('GOOGLE_CLIENT_SECRET','synthetic-only')
    mocks.verifyIdToken.mockReset()
    mocks.getToken.mockReset().mockResolvedValue({tokens:{access_token:'synthetic-token',scope:'https://www.googleapis.com/auth/gmail.readonly'}})
  })
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers() })
  it('separates scopes and uses secure state cookies', async () => {
    const {result} = await start()
    expect(result.headers.get('Set-Cookie')).toMatch(/HttpOnly; SameSite=Lax; Path=\/google\/callback; Max-Age=300; Secure/)
    const url = new URL((result.value as {url:string}).url)
    expect(url.searchParams.get('scope')).toBe('https://www.googleapis.com/auth/gmail.readonly')
    expect(url.searchParams.get('code_challenge')).toBe('synthetic-challenge')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    const login=await action({action:'login'})
    expect((login.value as {url:string}).url).not.toContain('gmail.readonly')
  })
  it('requires cookie, consumes state once and binds inbox to browser', async () => {
    const {state,cookie}=await start()
    const url='/google/callback?state='+state+'&code=synthetic'
    await callback(request(url),response().res,config())
    expect(mocks.getToken).not.toHaveBeenCalled()
    await callback(request(url,cookie),response().res,config())
    await callback(request(url,cookie),response().res,config())
    expect(mocks.getToken).toHaveBeenCalledExactlyOnceWith({code:'synthetic',codeVerifier:'synthetic-verifier'})
    const {handle,mail}=await finish()
    expect(mail).not.toBe('briefready_mail='+handle)
    expect((await action({action:'search',handle})).status).toBe(401)
    expect((await action({action:'close',handle},mail)).status).toBe(200)
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('permits repeated searches but consumes each grant after one selected message', async () => {
    let {handle,mail}=await finish()
    const fetcher=vi.fn(async (url:string) => {
      const requestUrl=new URL(url)
      const id=requestUrl.pathname.split('/').pop()!
      if (requestUrl.searchParams.get('format')==='metadata')
        return Response.json({payload:{headers:[{name:'Subject',value:'Synthetic '+id}]},sizeEstimate:30})
      if (requestUrl.searchParams.get('format')==='raw')
        return Response.json({raw:Buffer.from('Subject: Synthetic '+id+'\r\n\r\nBuild '+id+'.').toString('base64url')})
      return Response.json({messages:['one','two','three'].map(id=>({id}))})
    })
    vi.stubGlobal('fetch',fetcher)
    expect((await action({action:'import',handle,id:'unlisted'},mail)).status).toBe(400)
    expect(fetcher).not.toHaveBeenCalled()
    for (const query of ['first search','second search']) {
      const result=await action({action:'search',handle,query},mail)
      expect(result.status).toBe(200)
      expect((result.value as {messages:{id:string}[]}).messages.map(m=>m.id)).toEqual(['one','two','three'])
    }
    for (const id of ['one','two','three']) {
      const imported=await action({action:'import',handle,id},mail)
      expect(imported.status).toBe(200)
      const data=(imported.value as {data:string}).data
      expect(Buffer.from(data,'base64').toString()).toContain('Build '+id+'.')
      expect(JSON.stringify(imported.value)).not.toContain('synthetic-token')
      expect(imported.headers.get('Set-Cookie')).toMatch(/briefready_mail=; HttpOnly; SameSite=Lax; Path=\/api\/google; Max-Age=0; Secure/)
      const calls=fetcher.mock.calls.length
      expect((await action({action:'search',handle},mail)).status).toBe(401)
      expect((await action({action:'import',handle,id},mail)).status).toBe(401)
      expect(fetcher).toHaveBeenCalledTimes(calls)
      if (id !== 'three') {
        const fresh=await finish()
        expect(fresh.handle).not.toBe(handle)
        ;({handle,mail}=fresh)
        expect((await action({action:'search',handle},mail)).status).toBe(200)
      }
    }
    expect(fetcher.mock.calls.filter(([url])=>String(url).includes('format=raw'))).toHaveLength(3)
  })
  it('blocks concurrent retrievals and invalidates an in-flight import on close', async () => {
    const {handle,mail}=await finish()
    let complete!: (response: Response) => void
    let started!: () => void
    let signal: AbortSignal | null | undefined
    const rawStarted=new Promise<void>(resolve=>{started=resolve})
    const fetcher=vi.fn(async (url:string, init?:RequestInit) => {
      if (url.includes('format=metadata'))
        return Response.json({payload:{headers:[{name:'Subject',value:'Synthetic'}]},sizeEstimate:30})
      if (url.includes('format=raw')) {
        signal=init?.signal
        started()
        return new Promise<Response>(resolve=>{complete=resolve})
      }
      return Response.json({messages:[{id:'allowed'}]})
    })
    vi.stubGlobal('fetch',fetcher)
    await action({action:'search',handle},mail)
    const retrieval=action({action:'import',handle,id:'allowed'},mail)
    await rawStarted
    expect((await action({action:'import',handle,id:'allowed'},mail)).status).toBe(409)
    expect(fetcher.mock.calls.filter(([url])=>url.includes('format=raw'))).toHaveLength(1)
    expect((await action({action:'close',handle},mail)).status).toBe(200)
    expect(signal?.aborted).toBe(true)
    complete(Response.json({raw:Buffer.from('Subject: Synthetic\r\n\r\nBuild a site.').toString('base64url')}))
    const result=await retrieval
    expect(result.status).toBe(401)
    expect(result.value).not.toHaveProperty('data')
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('does not return a selected message if the grant expires during retrieval', async () => {
    vi.useFakeTimers({toFake:['Date']})
    const {handle,mail}=await finish()
    vi.stubGlobal('fetch',vi.fn(async (url:string) => {
      if (url.includes('format=metadata'))
        return Response.json({payload:{headers:[{name:'Subject',value:'Synthetic'}]},sizeEstimate:30})
      if (url.includes('format=raw')) {
        vi.setSystemTime(Date.now()+300001)
        return Response.json({raw:Buffer.from('Subject: Synthetic\r\n\r\nBuild a site.').toString('base64url')})
      }
      return Response.json({messages:[{id:'allowed'}]})
    }))
    await action({action:'search',handle},mail)
    const result=await action({action:'import',handle,id:'allowed'},mail)
    expect(result.status).toBe(401)
    expect(result.value).not.toHaveProperty('data')
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('preserves a valid session after failed message retrieval', async () => {
    const {handle,mail}=await finish()
    const fetcher=vi.fn(async (url:string) => {
      if (url.includes('format=metadata'))
        return Response.json({payload:{headers:[{name:'Subject',value:'Synthetic'}]},sizeEstimate:30})
      if (url.includes('format=raw')) throw Error('synthetic fetch failure')
      return Response.json({messages:[{id:'allowed'}]})
    })
    vi.stubGlobal('fetch',fetcher)
    expect((await action({action:'search',handle},mail)).status).toBe(200)
    expect((await action({action:'import',handle,id:'allowed'},mail)).status).toBe(502)
    expect((await action({action:'search',handle},mail)).status).toBe(200)
  })
  it('isolates Gmail sessions by handle and browser cookie', async () => {
    const first=await finish()
    const second=await finish()
    vi.stubGlobal('fetch',vi.fn(async () => Response.json({messages:[]})))
    expect(first.handle).not.toBe(second.handle)
    expect((await action({action:'search',handle:first.handle},second.mail)).status).toBe(401)
    expect((await action({action:'search',handle:second.handle},first.mail)).status).toBe(401)
    expect((await action({action:'search',handle:first.handle},first.mail)).status).toBe(200)
  })
  it('caps access at an earlier Google token expiry without refreshing it', async () => {
    vi.useFakeTimers({toFake:['Date']})
    const now=Date.now()
    mocks.getToken.mockResolvedValue({tokens:{
      access_token:'synthetic-access-secret',
      refresh_token:'synthetic-refresh-secret',
      expiry_date:now+60000,
      scope:'https://www.googleapis.com/auth/gmail.readonly',
    }})
    const {handle,mail,mailCookie,callbackHtml}=await finish()
    expect(mailCookie).toMatch(/Max-Age=60/)
    expect(callbackHtml).not.toContain('synthetic-access-secret')
    expect(callbackHtml).not.toContain('synthetic-refresh-secret')
    vi.setSystemTime(now+60001)
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('does not expose access or refresh credentials in Gmail responses', async () => {
    mocks.getToken.mockResolvedValue({tokens:{
      access_token:'synthetic-access-secret',
      refresh_token:'synthetic-refresh-secret',
      scope:'https://www.googleapis.com/auth/gmail.readonly',
    }})
    const {handle,mail,callbackHtml}=await finish()
    const fetcher=vi.fn(async (_url:string, init?:RequestInit) => Response.json({messages:[]}))
    vi.stubGlobal('fetch',fetcher)
    const logs=[
      vi.spyOn(console,'log').mockImplementation(()=>{}),
      vi.spyOn(console,'warn').mockImplementation(()=>{}),
      vi.spyOn(console,'error').mockImplementation(()=>{}),
    ]
    const result=await action({action:'search',handle},mail)
    expect(result.status).toBe(200)
    expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({Authorization:'Bearer synthetic-access-secret'})
    expect(JSON.stringify(result.value)).not.toContain('synthetic-access-secret')
    expect(JSON.stringify(result.value)).not.toContain('synthetic-refresh-secret')
    expect(callbackHtml).not.toContain('synthetic-access-secret')
    expect(callbackHtml).not.toContain('synthetic-refresh-secret')
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled()
      log.mockRestore()
    }
  })
  it('normalizes email whitespace and invisible formatting characters', () => {
    expect(normalizeEmailText('\ufeff  Build\u200b  a website.\r\n\r\n\r\n Launch\u00ad soon. '))
      .toBe('Build a website.\n\nLaunch soon.')
  })
  it('creates an HttpOnly server session only from a verified Google subject', async () => {
    const root = mkdtempSync(join(tmpdir(), 'br-auth-session-'))
    const cfg = config(join(root, 'usage'))
    const abuse = new AbuseProtection(cfg)
    try {
      prepareVault(cfg)
      mocks.getToken.mockResolvedValue({ tokens: { id_token: 'synthetic-id-token' } })
      mocks.verifyIdToken.mockResolvedValue({
        getPayload: () => ({ sub: 'synthetic-google-subject', email_verified: true, email: 'person@example.invalid' }),
      })
      const login = await action({ action: 'login' })
      const state = new URL((login.value as { url: string }).url).searchParams.get('state')!
      const out = response()
      await callback(
        request('/google/callback?state=' + state + '&code=synthetic-code', 'briefready_state=' + state),
        out.res,
        cfg,
        abuse,
      )
      const cookies = out.headers.get('Set-Cookie') as string[]
      const authCookie = cookies.find(value => value.startsWith('briefready_ai_auth='))
      expect(authCookie).toMatch(/HttpOnly; SameSite=Lax; Path=\/; Max-Age=86400; Secure/)
      expect(out.html()).not.toContain('synthetic-google-subject')
      expect(out.html()).not.toContain('synthetic-id-token')
      const identity = abuse.resolveIdentity(
        request('/api/analyze', authCookie!.split(';', 1)[0]),
        response().res,
      )
      expect(identity.kind).toBe('authenticated')
      const loggedOut = response()
      let logoutStatus = 0
      await google(
        { action: 'logout' },
        request('/api/google', authCookie!.split(';', 1)[0]),
        loggedOut.res,
        (_value, status = 200) => { logoutStatus = status },
        cfg,
        abuse,
      )
      expect(logoutStatus).toBe(200)
      expect(loggedOut.headers.get('Set-Cookie')).toMatch(/briefready_ai_auth=; HttpOnly; SameSite=Lax; Path=\/; Max-Age=0; Secure/)
      expect(abuse.resolveIdentity(
        request('/api/analyze', authCookie!.split(';', 1)[0]),
        response().res,
      ).kind).toBe('guest')
    } finally {
      abuse.close()
      rmSync(root, { recursive: true, force: true })
    }
  })
  it('expires after five minutes with no refresh', async () => {
    vi.useFakeTimers({toFake:['Date']})
    const {handle,mail}=await finish()
    vi.setSystemTime(Date.now()+300001)
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('does not extend the five-minute expiry after searching', async () => {
    vi.useFakeTimers({toFake:['Date']})
    const now=Date.now()
    const {handle,mail}=await finish()
    vi.stubGlobal('fetch',vi.fn(async (url:string) => {
      if (url.includes('format=metadata'))
        return Response.json({payload:{headers:[{name:'Subject',value:'Synthetic'}]},sizeEstimate:30})
      if (url.includes('format=raw'))
        return Response.json({raw:Buffer.from('Subject: Synthetic\r\n\r\nBuild a site.').toString('base64url')})
      return Response.json({messages:[{id:'allowed'}]})
    }))
    vi.setSystemTime(now+240000)
    expect((await action({action:'search',handle},mail)).status).toBe(200)
    expect((await action({action:'search',handle},mail)).status).toBe(200)
    vi.setSystemTime(now+300001)
    expect((await action({action:'search',handle},mail)).status).toBe(401)
  })
  it('records 30-minute intended Gmail maximum while preserving current behavior', () => {
    expect(GMAIL_SESSION_CURRENT_MAX_MS).toBe(300000)
    expect(GMAIL_SESSION_INTENDED_MAX_MS).toBe(1800000)
    expect(GMAIL_SESSION_INTENDED_MAX_MS).toBeGreaterThan(GMAIL_SESSION_CURRENT_MAX_MS)
  })
})
