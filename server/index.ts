import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { create, propose, brief, validate, derive, head } from '../src/core/engine'
import { input, ClientReply } from '../src/core/contracts'
import { suggest, modelName, GeminiFailure, providerIssue } from './provider'
import { ingest } from './ingest'
const html = readFileSync('dist/index.html')
const seen = new Set<string>()
let count = 0
setInterval(() => {
  count = 0
}, 60000).unref()
createServer({ requestTimeout: 35000, headersTimeout: 10000, maxHeaderSize: 8192 }, async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  )
  const send = (value: unknown, status = 200) => {
    if (res.destroyed || res.writableEnded) return
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(value))
  }
  const url = req.url
  if (req.headers.host !== '127.0.0.1:5173') return send({}, 403)
  if (req.method === 'GET' && url?.split('?', 1)[0] === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    })
    return res.end(html)
  }
  if (
    req.method !== 'POST' ||
    req.headers.origin !== 'http://127.0.0.1:5173' ||
    req.headers['content-type'] !== 'application/json'
  )
    return send({}, 403)
  if (
    !url ||
    !['/api/analyze', '/api/ingest', '/api/clarify', '/api/acceptance', '/api/export'].includes(url)
  )
    return send({}, 404)
  if (++count > 60) return send({ error: 'Try again in a minute.' }, 429)
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  let token = ''
  try {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 7000000) return send({}, 413)
      chunks.push(chunk)
    }
    const body = JSON.parse(Buffer.concat(chunks).toString())
    const key = z.string().uuid().parse(body.token)
    if (seen.has(key)) return send({}, 409)
    seen.add(key)
    token = key
    if (url === '/api/ingest')
      return send(
        await ingest(
          z.string().min(1).max(180).parse(body.name),
          Buffer.from(
            z
              .string()
              .max(6_666_668)
              .regex(/^[A-Za-z0-9+/]+={0,2}$/)
              .refine((s) => s.length % 4 === 0)
              .parse(body.data),
            'base64',
          ),
          body.consent === true,
          controller.signal,
        ),
      )
    if (url === '/api/analyze') {
      const docs = input.parse(body.docs)
      let fallback = 'Local rules'
      const ai =
        body.consent === true
          ? await suggest(docs, controller.signal).catch((err: unknown) => {
              fallback =
                (err instanceof GeminiFailure && err.code === 'configuration'
                  ? 'Gemini configuration unavailable'
                  : err instanceof GeminiFailure && err.code === 'response'
                    ? 'Gemini response could not be validated'
                    : 'Gemini request unavailable') + ' • local rules'
              return undefined
            })
          : undefined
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
    if (token) setTimeout(() => seen.delete(token), 30000).unref()
  }
}).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
