import { describe, expect, test } from 'vitest'
import { brief, create, decide, head, propose, revise, validate } from '../src/core/engine'
import {
  approveBrief,
  approveCheck,
  briefDocument,
  developerSpecification,
  groupedEvidence,
  recordPassedCheck,
} from '../src/core/briefDocument'
import { VerifiedBrief } from '../src/core/contracts'
import { decodeEditorial, encodeEditorial } from '../src/core/handover'
import { request } from './scenario'
import { festivalRequest } from './refinementFixture'

const doc = (text: string, id = 'original') => ({ id, name: 'Client request', text, origin: 'text' as const })
const project = (text: string, name = 'Client project') => create([doc(text)], name)
export const dentalRequest =
  'We need a website for our dental clinic. Include appointment booking only if it fits the budget. We do not need a mobile application. Our maximum budget is ₹45,000. The website must be ready before March 14.'
const museum =
  'We need a portal for our museum collection. Visitors should be able to search records and download catalogues. Do not include checkout. Our budget is $800. Launch June 3.'

describe.each([
  [
    'restaurant',
    request,
    /Open the Home page/,
    /view the agreed digital menu/,
    /does not exceed ₹25,000/,
    /no online payment functionality/,
  ],
  [
    'dental clinic',
    dentalRequest,
    /appointment booking only if it fits the budget/i,
    /March 14/,
    /does not exceed ₹45,000/,
    /mobile application/,
  ],
  [
    'technical festival',
    festivalRequest,
    /verify that the registration is recorded/,
    /receives the confirmation email/,
    /February 10/,
    /does not exceed ₹30,000/,
  ],
  ['museum portal', museum, /search records/i, /download catalogues/i, /does not exceed \$800/, /checkout/],
] as const)('%s completion checklist', (_name, scope, ...expected) => {
  test('uses the stated scope, terms and constraints', () => {
    const output = briefDocument(project(scope))
    const tests = output.checklist.map((c) => c.test).join('\n')
    for (const pattern of expected) expect(tests).toMatch(pattern)
    expect(tests).not.toMatch(/Exercise the agreed flow with representative valid input/)
    expect(
      output.checklist.every((c) => c.approval === 'Proposed' && c.result === 'No result recorded'),
    ).toBe(true)
  })
})

test('requirements sharing a quotation show one excerpt and retain separate verified references', () => {
  const s = project(request)
  const groups = groupedEvidence(brief(s), head(s).docs)
  const pages = groups.find((group) => group.quote.includes('Home, Menu and Contact'))
  expect(pages?.requirements.map((r) => r.name)).toEqual(
    expect.arrayContaining(['Home page', 'Menu page', 'Contact page']),
  )
  expect(pages?.requirements.every((r) => r.status === 'Verified against source')).toBe(true)
  expect(groups.map((g) => g.quote).filter((q) => q === pages?.quote)).toHaveLength(1)
  expect(pages?.requirements[0].reference.start).toBeGreaterThanOrEqual(0)
  const unresolved = briefDocument(project(festivalRequest)).evidence.find((group) =>
    group.quote.includes('not finalized'),
  )
  expect(unresolved?.requirements[0].status).toContain('needs review')
})

test('structured developer export retains exact typed scope, checks, decisions and raw evidence', () => {
  const s = project(dentalRequest)
  const legacy = brief(s)
  expect(VerifiedBrief.safeParse(legacy).success).toBe(true)
  const result = JSON.parse(JSON.stringify(developerSpecification(s)))
  expect(result.formatVersion).toBe(1)
  expect(result.requirements).toEqual(legacy.requirements)
  expect(result.coverage).toEqual(legacy.coverage)
  expect(result.decisions.map((q: { question: string }) => q.question).join('\n')).toEqual(
    legacy.sections.Questions,
  )
  expect(result.sections.find(({ id }: { id: string }) => id === 'Criteria').entries).toEqual(
    briefDocument(s).sections.find(({ id }) => id === 'Criteria')?.rows,
  )
  expect(briefDocument(s).sections.map((section) => section.id)).not.toContain('Coding prompt')
})

test('approval, a manually recorded result and edited notes keep distinct versioned states', () => {
  const s = project('Build a client portal. Our budget is $500. Launch January 10.')
  const c = brief(s).criteria[0]
  expect(() => recordPassedCheck(s, c.id)).toThrow(/Approve the check/)
  const approved = approveCheck(s, c.id)
  expect(briefDocument(approved).checklist[0].result).toBe('No result recorded')
  const passed = recordPassedCheck(approved, c.id)
  const v = head(passed)
  const edited = revise(passed, 'Edited handover fields', {
    ...v,
    notes: encodeEditorial({ 'Delivery notes': 'Agreed handover package.' }, v.notes),
  })
  expect(briefDocument(edited).checklist[0].result).toBe('Passed · recorded')
  expect(decodeEditorial(head(edited).notes)['Delivery notes']).toBe('Agreed handover package.')
  const signed = approveBrief(edited)
  expect(briefDocument(signed).status).toBe('Approved brief')
  expect(briefDocument({ ...signed, name: 'Different title' }).status).toBe('Draft brief')
  expect(() => approveBrief(project(dentalRequest))).toThrow(/Resolve open scope/)
  expect(briefDocument(revise(signed, 'Restored', head(s))).status).toBe('Draft brief')
})

test('historical approvals still verify the exact prior wording', () => {
  const s = project('Build search. Our budget is $500. Launch January 10.')
  const older = revise(s, 'Approved AC-R1', { ...head(s), accepted: ['AC-R1'] })
  expect(brief(older).criteria[0].test).toContain('Exercise the agreed flow')
  const passed = recordPassedCheck(older, 'AC-R1')
  expect(brief(passed).criteria[0].test).toEqual(brief(older).criteria[0].test)
  expect(validate(passed)).toEqual(passed)
})

test('approved scope changes clear test execution records for changed requirements', () => {
  const s = project('Include online payments. Our budget is $500. Launch January 10.')
  const check = brief(s).criteria.find(
    (c) => c.requirement === head(s).items.find((r) => r.key === 'payment')?.id,
  )!
  const passed = recordPassedCheck(approveCheck(s, check.id), check.id)
  const p = propose(passed, 'Exclude online payments.')
  const next = decide({ ...passed, proposals: [p] }, 0, 'approved')
  expect(briefDocument(next).checklist.find((c) => c.id === check.id)).toMatchObject({
    approval: 'Proposed',
    result: 'No result recorded',
  })
})
