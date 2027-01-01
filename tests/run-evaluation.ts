import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { Benchmark } from '../src/core/evaluate'
import { assessSources, NoProjectScope } from '../src/core/evidence'
import { redactBriefData } from '../src/core/privacy'
import { create, head, derive, preview, propose } from '../src/core/engine'
import { extractionStages, modelName } from '../server/provider'
import type { Doc, Session } from '../src/core/contracts'

function prediction(session: Session, reply?: string) {
  const v = head(session)
  const graph = derive(v)
  let update: unknown = null
  if (reply) {
    try {
      const proposal = propose(session, reply, undefined, 'reply:' + v.docs[0].id)
      const p = preview(session, proposal)
      update = { proposed: proposal.items, findings: p.findings }
    } catch {
      update = { status: 'needs manual targeting or valid input' }
    }
  }
  return { requirements: v.items, decisions: graph.questions, coverage: graph.coverage, update }
}

function predict(docs: Doc[], id: string, reply?: string, ai?: unknown, mode?: string) {
  try {
    return prediction(create(docs, id, ai, mode), reply)
  } catch (error) {
    if (!(error instanceof NoProjectScope)) throw error
    return { requirements: [], decisions: [], coverage: [], update: null, status: 'no project scope' }
  }
}

async function main() {
  const [source, destination, ...flags] = process.argv.slice(2)
  if (!source || !destination || flags.some((flag) => flag !== '--live-gemini'))
    throw Error('Usage: npm run evaluate -- gold.json NEW-output.json [--live-gemini]')
  const live = flags.includes('--live-gemini')
  if (live && !process.env.GEMINI_API_KEY?.trim()) throw Error('Live runs require GEMINI_API_KEY.')
  const bytes = readFileSync(source)
  const dataset = Benchmark.extend({
    id: z.string().trim().min(1),
    request: z.string().min(1).max(50_000),
    reply: z.string().min(1).max(12_000).optional(),
  })
    .array()
    .min(1)
    .max(500)
    .parse(JSON.parse(bytes.toString()))
  if (new Set(dataset.map((row) => row.id)).size !== dataset.length) throw Error('Duplicate benchmark IDs.')
  if (new Set(dataset.map((row) => row.split)).size !== 1)
    throw Error('Run development and held-out sets independently.')
  const rows = []
  let failures = 0
  for (const c of dataset) {
    const docs: Doc[] = [{ id: c.id, name: 'Benchmark input', text: c.request, origin: 'text' }]
    const offline = predict(docs, c.id, c.reply)
    if (!live) {
      rows.push({ id: c.id, split: c.split, offline, live: null })
      continue
    }
    if (!assessSources(docs).scope.length) {
      rows.push({ id: c.id, split: c.split, offline, live: { status: 'not run · no eligible scope' } })
      continue
    }
    try {
      const { raw, exact, verified } = await extractionStages(docs, AbortSignal.timeout(65000))
      rows.push({
        id: c.id,
        split: c.split,
        offline,
        live: {
          raw,
          exact,
          semanticCandidates: verified,
          full: predict(docs, c.id, c.reply, verified, 'Google Gemini (' + modelName() + ') + local rules'),
        },
      })
    } catch {
      failures++
      rows.push({ id: c.id, split: c.split, offline, live: { status: 'failed' } })
    }
  }
  const digest = (data: Buffer) => createHash('sha256').update(data).digest('hex')
  const sourcePaths = [
    'src/core/engine.ts',
    'src/core/evidence.ts',
    'src/core/intent.ts',
    'src/core/language.ts',
    'src/core/privacy.ts',
    'src/core/acceptance.ts',
    'server/provider.ts',
    'tests/run-evaluation.ts',
  ]
  const payload = {
    generatedAt: new Date().toISOString(),
    datasetSha256: digest(bytes),
    model: live ? modelName() : null,
    runtime: process.version,
    fileSha256: Object.fromEntries(sourcePaths.map((p) => [p, digest(readFileSync(p))])),
    note: 'Prediction artifacts only. A reviewer must map to gold tags and annotate observations before scoring.',
    failures,
    rows,
  }
  writeFileSync(destination, JSON.stringify(redactBriefData(payload), null, 2), { flag: 'wx', mode: 0o600 })
  console.log(
    'Captured ' + rows.length + ' cases, ' + failures + ' live failures. No benchmark scores computed.',
  )
  if (failures) process.exitCode = 1
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message.slice(0, 160) : 'Evaluation failed.')
  process.exitCode = 1
})
