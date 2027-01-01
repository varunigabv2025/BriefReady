import { afterEach, expect, test, vi } from 'vitest'
import { suggest, analysisFailureMode } from '../server/provider'
import { analysisMode, httpAnalysisFallback } from '../src/core/analysisMode'
import { create, head } from '../src/core/engine'
import type { Doc } from '../src/core/contracts'

const provider = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: provider }
  },
}))
const docs: Doc[] = [
  { id: 'request', name: 'Client request', origin: 'text', text: 'Build a gallery website.' },
  { id: 'attached', name: 'Scope.txt', origin: 'text', text: 'No online payments. Our budget is $500.' },
]
const signal = () => new AbortController().signal
afterEach(() => {
  vi.unstubAllEnvs()
  provider.mockReset()
})
function verifyFallback(error: unknown, expected: string) {
  const mode = analysisFailureMode(error)
  const result = create(docs, 'Synthetic gallery', undefined, mode)
  expect(analysisMode(result.mode)).toMatchObject({ live: false, label: 'Limited local analysis' })
  expect(analysisMode(result.mode).detail).toContain(expected)
  expect(analysisMode(result.mode).detail).toContain('Using local rules, not Gemini')
  expect(head(result).docs).toEqual(docs)
  expect(head(result).items.some(item => item.mode === 'excluded')).toBe(true)
  expect(result.mode).not.toContain('synthetic upstream detail')
}
test.each([
  [429, 'provider quota or rate limit'],
  [503, 'temporarily unavailable'],
] as const)('Gemini HTTP %i retains a safe cause and the sources', async (status, expected) => {
  vi.stubEnv('GEMINI_API_KEY', 'mock')
  provider.mockRejectedValue({ status, message: 'synthetic upstream detail' })
  const attempts: boolean[] = []
  const error = await suggest(docs, signal(), { onAttempt: ok => attempts.push(ok) }).catch(e => e)
  verifyFallback(error, expected)
  expect(provider).toHaveBeenCalledTimes(2) // Existing bounded provider retry, both attempts counted.
  expect(attempts).toEqual([false, false])
})
test('Gemini timeout retains a safe cause and source data', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'mock')
  provider.mockImplementationOnce(({config}: {config: {abortSignal: AbortSignal}}) =>
    new Promise((_resolve, reject) => {
      config.abortSignal.addEventListener('abort', () => reject(Error('synthetic upstream detail')), { once: true })
    }))
  const error = await suggest(docs, signal(), {timeoutMs: 20}).catch(e => e)
  verifyFallback(error, 'timed out')
  expect(provider).toHaveBeenCalledTimes(1)
})
test('missing Gemini configuration falls back without a provider call', async () => {
  vi.stubEnv('GEMINI_API_KEY', '')
  const error = await suggest(docs, signal()).catch(e => e)
  verifyFallback(error, 'local server configuration')
  expect(provider).not.toHaveBeenCalled()
})
test('successful Gemini analysis with no model candidates is labelled live without inventing findings', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'mock')
  provider.mockResolvedValueOnce({ text: '{"claims":[]}' })
  const ai = await suggest(docs, signal())
  const result = create(docs, 'Synthetic gallery', ai, 'Google Gemini (mock) • 0 model-checked candidates; human review required')
  expect(analysisMode(result.mode)).toMatchObject({ live: true, label: 'Live AI analysis' })
  expect(analysisMode(result.mode).detail).toContain('no supported suggestions')
  expect(head(result).docs).toEqual(docs)
  expect(provider).toHaveBeenCalledTimes(1)
})
test.each([
  [403, undefined, true, 'backend rejected the request'],
  [404, undefined, true, 'analysis endpoint was not found'],
  [502, undefined, true, 'gateway could not reach'],
  [429, 'AI request limit reached. Try again later.', true, 'Gemini request limit was reached'],
  [429, 'Try again shortly.', true, 'analysis service is rate limited'],
  [503, 'AI processing is temporarily disabled.', true, 'temporarily disabled'],
  [503, 'AI usage controls are unavailable. Try again later.', true, 'usage controls are unavailable'],
  [503, 'Gemini configuration unavailable', true, 'local server configuration'],
  [503, undefined, true, 'Gemini is temporarily unavailable'],
  [503, undefined, false, 'analysis service was unavailable'],
  [504, undefined, true, 'timed out'],
] as const)('analysis HTTP %i fallback (%s, consent %s)', (status, error, consent, expected) => {
  const mode = httpAnalysisFallback(status, error, consent)
  const result = analysisMode(mode)
  expect(result.live).toBe(false)
  expect(result.detail).toContain(expected)
  expect(result.detail).toContain('Using local rules, not Gemini')
})
test('unknown server text is not copied into the saved fallback mode', () => {
  expect(httpAnalysisFallback(429, 'synthetic untrusted upstream message')).not.toContain('untrusted')
  expect(analysisMode('Local rules').detail).toContain('Gemini was not requested')
})

test('async durable provider-attempt accounting is awaited and a failed write blocks retries', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'mock')
  provider.mockRejectedValue({ status: 429, message: 'synthetic upstream detail' })
  let persisted = false
  const accountingFailure = new Error('synthetic accounting failure')
  await expect(suggest(docs, signal(), { onAttempt: async () => {
    await Promise.resolve()
    persisted = true
    throw accountingFailure
  } })).rejects.toBe(accountingFailure)
  expect(persisted).toBe(true)
  expect(provider).toHaveBeenCalledTimes(1)
})
