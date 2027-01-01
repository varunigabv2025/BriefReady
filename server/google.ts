import { OAuth2Client } from 'google-auth-library'
import { randomBytes, createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { RuntimeConfig } from './config'
import type { AbuseController } from './abuse'

const gmail = 'https://www.googleapis.com/auth/gmail.readonly'
export const GMAIL_SESSION_CURRENT_MAX_MS = 300000
export const GMAIL_SESSION_INTENDED_MAX_MS = 1800000
const random = () => randomBytes(32).toString('base64url')
const pending = new Map<string, { expires: number; mail: boolean; verifier: string }>()
const inboxes = new Map<string, { expires: number; access: string; binding: string; allowed: Set<string>; importing: boolean; abort: AbortController }>()
// Invalidate BriefReady's grant, not the Google account-wide consent.
function revokeInbox(handle: string) {
  const session = inboxes.get(handle)
  if (!session) return
  inboxes.delete(handle)
  session.access = ''
  session.allowed.clear()
  session.abort.abort()
}
setInterval(() => {
  for (const [key, row] of pending) if (row.expires <= Date.now()) pending.delete(key)
  for (const [key, row] of inboxes) if (row.expires <= Date.now()) revokeInbox(key)
}, 60000).unref()

function client(config: RuntimeConfig) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) return new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, config.redirect)
}

export function vault(sub: string, config: RuntimeConfig) {
  if (config.storage.kind !== 'sqlite') throw Error('Local vault unavailable in PostgreSQL mode')
  const id = createHash('sha256').update(sub).digest('hex')
  if (!config.production) mkdirSync(config.vaultDir, { recursive: true, mode: 0o700 })
  const path = join(config.vaultDir, id + '.key')
  try {
    writeFileSync(path, randomBytes(32), { mode: 0o600, flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  const key = readFileSync(path)
  if (key.length !== 32) throw Error('Invalid key')
  return { id, key: key.toString('base64') }
}

function cookie(req: IncomingMessage, name: string) {
  return req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(name + '='))?.slice(name.length + 1)
}
function sessionCookie(name: string, value: string, path: string, age: number, config: RuntimeConfig) {
  return name + '=' + value + '; HttpOnly; SameSite=Lax; Path=' + path + '; Max-Age=' + age + (config.production ? '; Secure' : '')
}
async function within<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('Google timeout')), ms)
    })])
  } finally { clearTimeout(timer) }
}
export async function callback(
  req: IncomingMessage,
  res: ServerResponse,
  config: RuntimeConfig,
  abuse?: AbuseController,
  accountVault?: (sub: string) => Promise<{ id: string; key: string }>,
) {
  const query = new URL(req.url!, config.frontend).searchParams
  const state = query.get('state') || ''
  const entry = pending.get(state)
  const code = query.get('code')
  const oauth = client(config)
  let result: object = { error: 'Google authorization could not finish. Try again.' }
  try {
    if (entry && entry.expires > Date.now() && oauth &&
        cookie(req, 'briefready_state') === state) {
      pending.delete(state)
      res.setHeader('Set-Cookie', sessionCookie('briefready_state', '', '/google/callback', 0, config))
      if (!code || query.has('error')) throw Error()
      const { tokens } = await within(oauth.getToken({ code, codeVerifier: entry.verifier }))
      if (entry.mail) {
        if (!tokens.access_token || !tokens.scope?.split(' ').includes(gmail)) throw Error()
        const handle = random(), binding = random()
        const expires = Math.min(Date.now() + GMAIL_SESSION_CURRENT_MAX_MS, tokens.expiry_date ?? Infinity)
        if (expires <= Date.now()) throw Error()
        inboxes.set(handle, { access: tokens.access_token, binding, expires, allowed: new Set(), importing: false, abort: new AbortController() })
        res.setHeader('Set-Cookie', [
          sessionCookie('briefready_state', '', '/google/callback', 0, config),
          sessionCookie('briefready_mail', binding, '/api/google', Math.ceil((expires - Date.now()) / 1000), config),
        ])
        result = { handle }
      } else {
        if (!tokens.id_token) throw Error()
        const ticket = await within(oauth.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID }))
        const user = ticket.getPayload()
        if (!user?.sub || !user.email_verified || !user.email) throw Error()
        if (!abuse) throw Error()
        const account = accountVault ? await accountVault(user.sub) : vault(user.sub, config)
        const session = await abuse.issueAuthenticatedSession(user.sub)
        res.setHeader('Set-Cookie', [
          sessionCookie('briefready_state', '', '/google/callback', 0, config),
          abuse.authenticatedCookie(session),
        ])
        result = { ...account, email: user.email }
      }
    }
  } catch {
    result = { error: 'Google could not verify access. Check the account and app permissions.' }
  }
  const nonce = random()
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; script-src 'nonce-" + nonce + "'")
  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  res.end(`<p>Return to BriefReady. You can close this window.</p><script nonce="${nonce}">
    window.opener?.postMessage(${JSON.stringify(result).replaceAll('<','\\u003c')}, ${JSON.stringify(config.frontend)});window.close()
  </script>`)
}

export async function google(
  body: Record<string, unknown>,
  req: IncomingMessage,
  res: ServerResponse,
  send: (value: unknown, status?: number) => void,
  config: RuntimeConfig,
  abuse?: AbuseController,
) {
  if (body.action === 'logout') {
    if (!abuse) return send({}, 503)
    await abuse.revokeAuthenticatedSession(cookie(req, 'briefready_ai_auth'))
    res.setHeader('Set-Cookie', abuse.clearAuthenticatedCookie())
    return send({})
  }
  const oauth = client(config)
  if (!oauth) return send({error:'Google requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the server .env file.'},503)
  try {
    if (body.action === 'login' || body.action === 'mail') {
      const state = random()
      const mail = body.action === 'mail'
      const { codeVerifier, codeChallenge } = await oauth.generateCodeVerifierAsync()
      pending.set(state, { mail, verifier: codeVerifier, expires: Date.now() + GMAIL_SESSION_CURRENT_MAX_MS })
      res.setHeader('Set-Cookie', sessionCookie('briefready_state', state, '/google/callback', 300, config))
      const url = new URL(oauth.generateAuthUrl({ state, scope: mail ? [gmail] : ['openid', 'email'], prompt: 'select_account', access_type:'online' }))
      url.searchParams.set('code_challenge',codeChallenge!)
      url.searchParams.set('code_challenge_method','S256')
      return send({url:url.href})
    }
    const handle = String(body.handle)
    const session = inboxes.get(handle)
    if (!session || cookie(req, 'briefready_mail') !== session.binding) return send({error:'Reconnect Gmail to continue.'},401)
    if (session.expires <= Date.now()) {
      revokeInbox(handle)
      res.setHeader('Set-Cookie', sessionCookie('briefready_mail', '', '/api/google', 0, config))
      return send({error:'Reconnect Gmail to continue.'},401)
    }
    if (body.action === 'close') {
      revokeInbox(handle)
      res.setHeader('Set-Cookie', sessionCookie('briefready_mail', '', '/api/google', 0, config))
      return send({})
    }
    if (session.importing) return send({error:'A Gmail import is already in progress.'},409)
    async function read(path: string) {
      if (session!.expires <= Date.now() || inboxes.get(handle) !== session) throw Error()
      const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages' + path, {
        headers:{ Authorization:'Bearer ' + session!.access }, signal:AbortSignal.any([session!.abort.signal, AbortSignal.timeout(12000)]),
      })
      if (!response.ok) throw Error()
      return response.json()
    }
    if (body.action === 'search') {
      const query = new URLSearchParams({ maxResults:'6', q: String(body.query || '').slice(0,250) })
      const list = await read('?' + query)
      const messages = await Promise.all((list.messages ?? []).map(async ({id}: {id:string}) => {
        const meta = await read('/' + encodeURIComponent(id) + '?format=metadata&metadataHeaders=Subject&fields=payload(headers),sizeEstimate')
        const subject = meta.payload?.headers?.find((h:{name:string}) => h.name.toLowerCase() === 'subject')?.value
        return {id, subject:subject || '(No subject)', size:meta.sizeEstimate}
      }))
      if (session.expires <= Date.now() || inboxes.get(handle) !== session) return send({error:'Reconnect Gmail to continue.'},401)
      session.allowed = new Set(messages.filter(m => m.size <= 5000000).map(m => m.id))
      return send({messages})
    }
    if (body.action === 'import' && typeof body.id === 'string' && session.allowed.has(body.id)) {
      session.importing = true
      try {
        const data = await read('/' + encodeURIComponent(body.id) + '?format=raw&fields=raw')
        if (session.expires <= Date.now() || inboxes.get(handle) !== session)
          return send({error:'Reconnect Gmail to continue.'},401)
        const bytes = Buffer.from(data.raw, 'base64url')
        if (bytes.length > 5000000) return send({error:'Choose an email under 5 MB.'},413)
        // Consume the grant before returning the selected message to the browser.
        // Even a declined replacement or failed client-side parse must reconnect.
        revokeInbox(handle)
        res.setHeader('Set-Cookie', sessionCookie('briefready_mail', '', '/api/google', 0, config))
        return send({data:bytes.toString('base64')})
      } finally {
        session.importing = false
      }
    }
    return send({},400)
  } catch {
    return send({error:'Google is unavailable. Check the OAuth settings and Gmail API access.'},502)
  }
}
