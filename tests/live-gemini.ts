import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { modelName, extractionStages, providerIssue, redact, textGenerationSmoke, transcribe } from '../server/provider'
import { ingest } from '../server/ingest'
import { create, head } from '../src/core/engine'
import { auditEngineChecks, auditText, engineNames } from './audit-engines'

const mediaFixtures = [
  ['exclusion.png', /no\s+online\s+payments/i],
  ['exclusion.jpg', /no\s+online\s+payments/i],
  ['museum.wav', /weekly\s+digest/i],
  ['museum.mp3', /weekly\s+digest/i],
  ['gallery.mp4', /gallery\s+hours/i],
] as const
const marker = 'Gemini verification'

async function smoke() {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    console.error('LIVE GEMINI NOT RUN: configure GEMINI_API_KEY in the local .env. See docs/gemini.md.')
    process.exitCode = 2
    return
  }
  const args = process.argv.slice(2)
  const audit = args.includes('--audit')
  const model = modelName()
  const providerCalls = { attempts: 0, succeeded: 0, failed: 0 }
  const onAttempt = (succeeded: boolean) => {
    providerCalls.attempts++
    if (succeeded) providerCalls.succeeded++
    else providerCalls.failed++
  }
  const providerOptions = { timeoutMs: 25_000, maxOutputTokens: 2048, onAttempt }
  let failures = 0
  function result(check: string, status: 'pass' | 'fail' | 'not run', detail: string, extra: object = {}) {
    console.log(JSON.stringify({ audit: marker, check, status, detail, ...extra }))
    if (status === 'fail') failures++
  }
  try {
    await textGenerationSmoke(AbortSignal.timeout(30_000), { timeoutMs: 25_000, onAttempt })
    result('Plain-text generation', 'pass', 'Gemini returned text without structured-output parameters', { model })
  } catch (error) {
    result('Plain-text generation', 'fail', providerIssue(error), { model })
    if (audit)
      for (const name of engineNames)
        result(name, 'not run', 'Plain-text preflight did not succeed')
    console.log(JSON.stringify({ audit: marker, model, mediaChecks: 0, providerCalls, failures }))
    process.exitCode = 1
    return
  }
  let checksRecorded = false
  try {
    const source = [
      'From: synthetic@example.invalid',
      'Subject: Fictional museum project',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      auditText,
      'Reference: https://example.invalid/spec?utm_source=synthetic.',
    ].join('\r\n')
    const docs = await ingest(
      'Synthetic project.eml',
      Buffer.from(source),
      false,
      AbortSignal.timeout(30_000),
    )
    const urlRetained = docs.length === 1 && docs[0].text.includes('https://example.invalid/spec?utm_source=synthetic')
    const outboundMasked = docs.length === 1 &&
      !redact(docs[0].text).includes('example.invalid') &&
      !redact(docs[0].text).includes('utm_source')
    result(
      'Synthetic EML ingestion and URL handling',
      urlRetained && outboundMasked ? 'pass' : 'fail',
      urlRetained && outboundMasked
        ? 'Original source retains the URL; provider-bound text masks the host and tracking parameter'
        : 'Source parsing, URL retention or outbound masking assertion failed',
      { documents: docs.length },
    )
    const s = await extractionStages(docs, AbortSignal.timeout(60_000), providerOptions)
    result('Credentialed request', 'pass', 'Google Gemini returned schema-valid structured data', { model })
    const payment = s.verified.claims.some((c) => c.mode === 'excluded' && /online payments/i.test(c.quote))
    const conditional = s.exact.claims.some((c) => c.mode === 'conditional' && /booking/i.test(c.quote))
    result(
      'Conditional requirement',
      conditional ? 'pass' : 'fail',
      conditional ? 'Conditional booking scope retained as structured data' : 'Conditional booking scope not retained',
      { exact: s.exact.claims.length },
    )
    result(
      'Text extraction',
      s.raw.claims.length && payment ? 'pass' : 'fail',
      payment
        ? 'Exclusion corroborated'
        : 'Expected exact exclusion was missing or did not pass verification',
      { raw: s.raw.claims.length, exact: s.exact.claims.length, modelChecked: s.verified.claims.length },
    )
    if (audit) {
      const project = create(docs, 'Live audit', s.verified, 'Live Gemini')
      for (const check of auditEngineChecks(project))
        result(
          check.engine,
          check.passed ? 'pass' : 'fail',
          check.passed
            ? 'Assertions passed on the AI-seeded case'
            : 'Expected trace, review state or result missing',
        )
      checksRecorded = true
    }
  } catch (error) {
    result('Text or core audit', 'fail', providerIssue(error))
  }
  if (audit && !checksRecorded)
    for (const name of engineNames)
      result(name, 'not run', 'Credentialed text audit did not reach the engine checks')

  const files = args
    .filter((arg) => arg !== '--audit')
    .map((path, index) => ({
      path,
      label: 'Custom media ' + (index + 1),
      marker: undefined as RegExp | undefined,
    }))
  if (audit)
    for (const [file, expected] of mediaFixtures)
      files.push({
        path: fileURLToPath(new URL('./fixtures/gemini/' + file, import.meta.url)),
        label: file,
        marker: expected,
      })
  for (const { path, label, marker: expected } of files) {
    try {
      if (!statSync(path).isFile() || statSync(path).size > 5_000_000) {
        result(label, 'fail', 'Provide a file up to 5 MB.')
        continue
      }
      const transcripts = await ingest(
        basename(path),
        readFileSync(path),
        true,
        AbortSignal.timeout(35_000),
        async (media, signal) => transcribe(media, signal, providerOptions),
      )
      const project = create(transcripts, 'Media verification')
      const gate =
        transcripts.every((d) => d.origin === 'transcript' && /SHA256 [a-f0-9]{64}$/.test(d.name)) &&
        head(project).items.every((r) => r.status !== 'confirmed')
      const content = !expected || expected.test(transcripts.map((d) => d.text).join(' '))
      result(
        label,
        gate && content ? 'pass' : 'fail',
        !content
          ? 'Expected synthetic fixture phrase absent'
          : gate
            ? expected
              ? 'Expected phrase returned and transcript review gate enforced'
              : 'Transcript received and review gate enforced. Compare its content with the original.'
            : 'Transcript origin or review gate assertion failed',
        { segments: transcripts.length },
      )
    } catch (error) {
      result(label, 'fail', providerIssue(error))
    }
  }
  console.log(JSON.stringify({ audit: marker, model, mediaChecks: files.length, providerCalls, failures }))
  if (failures) process.exitCode = 1
}
smoke().catch((error) => {
  console.error('LIVE GEMINI FAILED: ' + providerIssue(error))
  process.exitCode = 1
})
