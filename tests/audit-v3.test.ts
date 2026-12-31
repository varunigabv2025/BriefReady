import { expect, test } from 'vitest'
import { create, head, reviewEvidence } from '../src/core/engine'
import { compatibleModelClaim } from '../src/core/intent'
import { auditEngineChecks, auditText, engineNames } from './audit-engines'
import { segment } from '../src/core/evidence'
const docs = [{ id: 'fixture', name: 'Test input', text: auditText, origin: 'text' as const }]
const clause = segment(docs)[0]
const candidate = {
  clause: clause.id,
  quote: clause.quote,
  label: 'Deliver a weekly digest',
  mode: 'required',
  kind: 'feature',
}
test('all seven audit assertions work with an explicitly synthetic provider candidate', () => {
  const checks = auditEngineChecks(create(docs, 'Automated harness fixture', { claims: [candidate] }))
  expect(checks.map((x) => x.engine)).toEqual(engineNames)
  expect(checks.filter((x) => !x.passed)).toEqual([])
})
test('offline output cannot accidentally pass a live engine audit', () => {
  const checks = auditEngineChecks(create(docs, 'Offline fixture'))
  expect(checks.every((x) => !x.passed)).toBe(true)
})
test.each([
  ['The gallery does not allow online payments.', 'Enable payments', 'required', false],
  ['No online payments.', 'Enable payments', 'excluded', false],
  ['Show the report only after review.', 'Show the report', 'required', false],
  ['An avatar is optional.', 'Add an avatar', 'required', false],
  ['Budget is $5,000.', 'Budget is $5000', 'required', true],
  ['Budget is $5,000.', 'Budget is €5,000', 'required', false],
  ['Budget is $5,000.', 'Budget is $5001', 'required', false],
])('model evidence compatibility checks %s → %s', (quote, label, mode, result) => {
  expect(compatibleModelClaim(quote, label, mode)).toBe(result)
})
test('engine rejects a contradictory AI candidate even without calling the provider', () => {
  const project = create(docs, 'Gate fixture', { claims: [{ ...candidate, label: 'No digest' }] })
  expect(head(project).items.some((r) => r.key.startsWith('ai:'))).toBe(false)
})
test('engine also enforces transcript review ahead of client approval', () => {
  const p = create([{ ...docs[0], text: 'No payments.', origin: 'transcript' }], 'Transcript fixture')
  expect(() => reviewEvidence(p, 'R1')).toThrow(/original media/)
  expect(head(reviewEvidence(p, 'R1', true)).items[0].e.semantic).toBe('human')
})
