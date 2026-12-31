import { describe, expect, test } from 'vitest'
import { brief, create, decide, derive, head, propose, validate } from '../src/core/engine'
import { exact, extract, literalSupport } from '../src/core/evidence'
import { analysisMode } from '../src/core/analysisMode'
import { festivalRequest } from './refinementFixture'

const source = (text: string) => [{ id: 'source', name: 'Client request', text, origin: 'text' as const }]
const project = (text: string) => create(source(text), 'Web')
test('festival scope is separated and traceable without a model', () => {
  const s = project(festivalRequest)
  const report = brief(s)
  expect(s.name).toBe('College Technical Festival Website')
  expect(report.sections.Required).toMatch(
    /technical festival[\s\S]*register for events[\s\S]*receive confirmation emails/i,
  )
  expect(report.sections.Conditions).toContain('Online payments only if the budget permits')
  expect(report.sections.Exclusions).toContain('We do not need a mobile application.')
  expect(report.sections.Constraints).toContain('before February 10')
  expect(report.sections.Constraints).toContain('₹30,000')
  expect(report.sections.Responsibilities).toBe('')
  expect(report.sections.Deliverables).not.toMatch(/posters|certificates|event descriptions/)
  expect(report.sections.Questions).not.toMatch(
    /delivery date|mobile application|Please clarify|confirmation emails/,
  )
  expect(report.sections.Questions.split('\n')).toHaveLength(5)
  const v = head(s)
  for (const r of v.items) {
    expect(v.docs[0].text.slice(r.e.start, r.e.end)).toBe(r.e.quote)
    expect(exact(r.e, v.docs)).toBe(true)
    if (r.status === 'confirmed') expect(literalSupport(r, v.docs)).toBe(true)
  }
  expect(derive(v).coverage.every((c) => c.requirements.length > 0)).toBe(true)
})
describe.each([
  [
    'Museum portal',
    'We need a portal for our museum collection. Visitors should be able to search records and download catalogues. Do not include checkout. It must be ready by May 6.',
    /search records[\s\S]*download catalogues/i,
    /Do not include checkout/,
    /ready by May 6/,
  ],
  [
    'Workshop',
    'Build a registration form. Include attendance reminders only if the budget permits. Our budget is $500. The workshop dates are not finalized. We have not decided who will prepare slides and name badges.',
    /registration form/i,
    /None recorded/,
    /\$500/,
  ],
  [
    'Municipal dashboard',
    'Build a public dashboard. The system must display application status and send alerts. We do not need a public account system. It must be delivered before June 1, but the launch dates are not finalized.',
    /display application status[\s\S]*send alerts/i,
    /do not need a public account system/,
    /before June 1/,
  ],
] as const)('%s', (_industry, request, required, excluded, constraints) => {
  test('classifies novel requirements with independent evidence', () => {
    const { sections } = brief(project(request))
    expect(sections.Required).toMatch(required)
    expect(sections.Exclusions).toMatch(excluded)
    expect(sections.Constraints).toMatch(constraints)
    expect(sections.Questions).not.toContain('Please clarify')
  })
})
test('qualifiers and genuine ambiguity do not become committed scope', () => {
  const s = project(
    'We might need multilingual chat or callbacks. We must show records if approval is granted. Do not include export but only if staff refuse.',
  )
  expect(brief(s).sections.Required).toBe('None recorded')
  expect(brief(s).sections.Unresolved).toContain('multilingual chat')
  expect(brief(s).sections.Exclusions).toBe('None recorded')
})
test('answers resolve matching decisions through versioned proposals and leave other questions open', () => {
  const s = project(festivalRequest)
  const v = head(s)
  const decision = v.items.find((r) => r.key === 'schedule:event')!
  const response = propose(s, 'The event will take place on February 12.', decision.id)
  const pending = { ...s, proposals: [response] }
  expect(brief(pending).sections.Questions).toContain('When will the event take place?')
  const approved = decide(pending, 0, 'approved')
  expect(brief(approved).sections.Questions).not.toContain('When will the event take place?')
  expect(brief(approved).sections.Questions).toContain('Who will provide posters?')
  const ownership = propose(approved, 'The developer will provide posters.')
  const final = decide({ ...approved, proposals: [...approved.proposals, ownership] }, 1, 'approved')
  expect(brief(final).sections.Questions).not.toContain('Who will provide posters?')
  expect(brief(final).sections.Responsibilities).toContain('developer will provide posters')
  expect(head(final).id).toBe('V3')
})
test('legacy whole-sentence records remain readable and forged interpretations fail', () => {
  const docs = source(festivalRequest)
  const fresh = project(festivalRequest)
  const legacy = extract(docs, 'V1', 0, undefined, true)
  expect(() => validate({ ...fresh, versions: [{ ...head(fresh), items: legacy }] })).not.toThrow()
  const current = head(fresh)
  const exclusion = current.items.find((r) => r.mode === 'excluded')!
  expect(literalSupport({ ...exclusion, mode: 'required' }, current.docs)).toBe(false)
  const deadline = current.items.find((r) => r.e.quote.includes('before February 10'))!
  expect(literalSupport({ ...deadline, label: 'Ready before February 10, 2027' }, current.docs)).toBe(false)
})
test('mode labels distinguish consent-free local, fallback, and returned model results', () => {
  expect(analysisMode('Offline • local rules').detail).toContain('offline')
  expect(analysisMode('Local rules').live).toBe(false)
  expect(analysisMode('Gemini configuration unavailable • local rules').detail).toContain('configuration')
  expect(analysisMode('Gemini response could not be validated • local rules').live).toBe(false)
  expect(
    analysisMode('Google Gemini (mock) • 0 model-checked candidates; human review required').detail,
  ).toContain('no supported suggestions')
})
