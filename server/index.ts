import { assessSources, NoProjectScope } from '../src/core/evidence'
import { callback, google } from './google'
import { createServer } from 'node:http'
import { loadConfig, prepareVault, trustedProxy } from './config'
import { readFileSync } from 'node:fs'
import { AbuseProtection, AIInputLimitError, AIStoreError, AIUnavailableError, QuotaExceededError, type AbuseController } from './abuse'
import { PostgresAbuseProtection } from './postgres'
import { z } from 'zod'
import { create, propose, brief, validate, derive, head } from '../src/core/engine'
import { input, ClientReply } from '../src/core/contracts'
import { suggest, transcribe, modelName, GeminiFailure, providerIssue, analysisFailureMode } from './provider'
import { ingest } from './ingest'
const config = loadConfig()
prepareVault(config)
const postgres = config.storage.kind === 'postgres' ? await PostgresAbuseProtection.create(config) : undefined
const abuse: AbuseController = postgres ?? new AbuseProtection(config)
if (!postgres) process.once('exit', () => {
  try { abuse.close() } catch { console.error(JSON.stringify({ event: 'ai_usage_lock_cleanup_failed' })) }
})
const html = config.production ? undefined : readFileSync('dist/index.html')
let draining = false
let active = 0
const maxActive = config.ai.httpMaxConcurrent
const seen = new Set<string>()
let count = 0
setInterval(() => {
  count = 0
}, 60000).unref()
const server = createServer({ requestTimeout: 35000, headersTimeout: 10000, maxHeaderSize: 8192 }, async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  )
  const send = (value: unknown, status = 200, headers: Record<string, string> = {}) => {
    if (res.destroyed || res.writableEnded) return
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers })
    res.end(JSON.stringify(value))
  }
  const url = req.url
  if (config.production) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  }
  if (req.method === 'GET' && url === '/healthz') return send({ status: draining ? 'draining' : 'ok' }, draining ? 503 : 200)
  if (draining) return send({ error: 'Service restarting. Try again.' }, 503)
  if (!trustedProxy(config, req.headers['x-briefready-proxy'])) return send({}, 403)
  if (!config.production && req.headers.host !== new URL(config.backend).host) return send({}, 403)
  if (req.method === 'GET' && url?.split('?', 1)[0] === '/google/callback') {
    if (++count > config.ai.httpPerMinute) return send({ error: 'Try again shortly.' }, 429, { 'Retry-After': '60' })
    if (active >= maxActive) return send({ error: 'Try again shortly.' }, 429, { 'Retry-After': '1' })
    active++
    try { return await callback(req, res, config, abuse, postgres ? sub => postgres.accountVault(sub) : undefined) } finally { active-- }
  }
  if (html && req.method === 'GET' && url?.split('?', 1)[0] === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    })
    return res.end(html)
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== config.frontend ||
    req.headers['content-type'] !== 'application/json'
  )
    return send({}, 403)
  if (
    !url ||
    !['/api/google', '/api/analyze', '/api/ingest', '/api/clarify', '/api/acceptance', '/api/export'].includes(url)
  )
    return send({}, 404)
  if (++count > config.ai.httpPerMinute) return send({ error: 'Try again in a minute.' }, 429, { 'Retry-After': '60' })
  if (active >= maxActive) return send({ error: 'Try again shortly.' }, 429, { 'Retry-After': '1' })
  active++
  const controller = new AbortController()
  const deadline = setTimeout(() => {
    controller.abort()
    send({ error: 'Request timed out. Try again.' }, 504)
    req.destroy()
  }, 35000)
  res.once('close', () => controller.abort())
  let token = ''
  try {
    if (Number(req.headers['content-length']) > config.ai.maxBodyBytes) {
      req.resume()
      return send({}, 413)
    }
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length
      if (size > config.ai.maxBodyBytes) { req.resume(); return send({}, 413) }
      chunks.push(chunk)
    }
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (!body || typeof body !== 'object' || Array.isArray(body)) return send({}, 400)
    if (url === '/api/google') return await google(body, req, res, send, config, abuse)
    const key = z.string().uuid().parse(body.token)
    if (seen.has(key)) return send({}, 409)
    seen.add(key)
    token = key
    if (url === '/api/ingest') {
      const name = z.string().min(1).max(180).parse(body.name)
      const bytes = Buffer.from(
        z
          .string()
          .max(Math.ceil(config.ai.maxBodyBytes / 3) * 4)
          .regex(/^[A-Za-z0-9+/]+={0,2}$/)
          .refine((value) => value.length % 4 === 0)
          .parse(body.data),
        'base64',
      )
      return send(
        await ingest(
          name,
          bytes,
          body.consent === true,
          controller.signal,
          async (media, signal) => {
            if (!config.ai.enabled) throw new AIUnavailableError()
            if (bytes.length > config.ai.maxInputBytes) throw new AIInputLimitError()
            const identity = await abuse.resolveIdentity(req, res)
            const reservation = await abuse.reserve(identity)
            let succeeded = false
            try {
              const result = await transcribe(media, signal, {
                timeoutMs: config.ai.timeoutMs,
                maxOutputTokens: config.ai.maxOutputTokens,
                onAttempt: (ok) => abuse.providerAttempt(reservation, ok),
              })
              succeeded = true
              return result
            } finally {
              await abuse.finish(reservation, succeeded)
            }
          },
        ),
      )
    }
    if (url === '/api/analyze') {
      const docs = input.parse(body.docs)
      const assessment = assessSources(docs)
      if (!assessment.scope.length) throw new NoProjectScope(assessment.intent)
      let fallback = 'Local rules'
      let ai: Awaited<ReturnType<typeof suggest>> | undefined
      if (body.consent === true) {
        if (!config.ai.enabled) throw new AIUnavailableError()
        if (Buffer.byteLength(JSON.stringify(docs), 'utf8') > config.ai.maxInputBytes)
          throw new AIInputLimitError()
        const identity = await abuse.resolveIdentity(req, res)
        const reservation = await abuse.reserve(identity)
        let succeeded = false
        try {
          try {
            ai = await suggest(docs, controller.signal, {
              timeoutMs: config.ai.timeoutMs,
              maxOutputTokens: config.ai.maxOutputTokens,
              onAttempt: (ok) => abuse.providerAttempt(reservation, ok),
            })
            succeeded = true
          } catch (err) {
            if (err instanceof AIStoreError) throw err
            fallback = analysisFailureMode(err)
          }
        } finally {
          await abuse.finish(reservation, succeeded)
        }
      }
      return send(
        create(
          docs,
          z.string().max(120).parse(body.name),
          ai,
          ai
            ? 'Google Gemini (' +
                modelName() +
                ') • ' +
                ai.claims.length +
                ' model-checked candidates; human review required'
            : fallback,
        ),
      )
    }
    const s = validate(body.session)
    if (url === '/api/clarify') {
      const reply = ClientReply.parse(body.reply)
      return send(propose(s, reply.text, reply.target))
    }
    if (url === '/api/acceptance') return send(derive(head(s)).criteria)
    if (url === '/api/export') return send(brief(s))
    send({}, 404)
  } catch (err) {
    if (err instanceof QuotaExceededError)
      return send({ error: 'AI request limit reached. Try again later.' }, 429, { 'Retry-After': String(err.retryAfter) })
    if (err instanceof AIUnavailableError)
      return send({ error: 'AI processing is temporarily disabled.' }, 503)
    if (err instanceof AIInputLimitError)
      return send({ error: 'AI input exceeds the configured size limit.' }, 413)
    if (err instanceof AIStoreError)
      return send({ error: 'AI usage controls are unavailable. Try again later.' }, 503)
    if (err instanceof NoProjectScope) return send({ code: err.name, error: err.message }, 422)
    if (err instanceof GeminiFailure && url === '/api/ingest')
      return send(
        { error: err.code === 'http' ? 'Gemini request unavailable' : providerIssue(err) },
        err.code === 'configuration' ? 503 : 502,
      )
    send(
      {
        error:
          url === '/api/ingest'
            ? 'File unreadable, unsupported or over limit. Media needs consent and a configured model.'
            : 'Invalid input or unsupported operation.',
      },
      400,
    )
  } finally {
    clearTimeout(deadline)
    active--
    if (token) setTimeout(() => seen.delete(token), 30000).unref()
  }
})
server.listen(config.port, config.host, () => console.log('BriefReady listening on port ' + config.port))
function shutdown() {
  if (draining) return
  draining = true
  server.close(async () => {
    try { await abuse.close(); process.exit(0) } catch { process.exit(1) }
  })
  server.closeIdleConnections()
  setTimeout(() => { server.closeAllConnections(); process.exit(1) }, 40000).unref()
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
