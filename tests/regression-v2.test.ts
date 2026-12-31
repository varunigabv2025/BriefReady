import { describe, expect, test } from 'vitest'
import {
  create,
  derive,
  head,
  guard,
  propose,
  preview,
  decide,
  brief,
  revise,
  validateGraph,
  validate,
} from '../src/core/engine'
import { pack, unpack, checkAppend } from '../src/core/storage'
import { encodeEditorial, decodeEditorial } from '../src/core/handover'
import { exact, literalSupport } from '../src/core/evidence'
const d = (text: string, id = 'source') => ({ id, text, name: id, origin: 'text' as const })
const project = (text: string) => create([d(text)], 'V2 regression')
const suites = [
  {
    name: 'Clinic intake',
    text: 'Build an intake form. Booking is conditional on budget. No payments.',
    reply: 'Include online payments.',
    related: 'payment',
    warning: 'Exclusion removed',
  },
  {
    name: 'Museum collection',
    text: 'Build search. Our budget is €600. Launch January 18.',
    reply: 'Our budget is €500.',
    related: 'budget',
    warning: 'Constraint changed',
  },
  {
    name: 'Training portal',
    text: 'Build search. Optional chat. Include booking only if approved.',
    reply: 'Include booking.',
    related: 'booking',
    warning: 'Condition removed',
  },
]
describe.each(suites)('$name', ({ text, reply, related, warning }) => {
  test('derives stable decision priorities and a valid dependency graph', () => {
    const v = head(project(text))
    const g = derive(v)
    expect(
      validateGraph(
        g.nodes.map((n) => n.id),
        g.edges,
      ),
    ).toEqual([])
    expect(g.questions.map((q) => q.rank)).toEqual(g.questions.map((q) => q.rank).sort((a, b) => b - a))
    expect(g.coverage.every((clause) => clause.requirements.length)).toBe(true)
  })
  test('proposes a reviewable update with warning and preserves unrelated data', () => {
    const s = project(text)
    const p = propose(s, reply)
    const pending = { ...s, proposals: [p] }
    expect(head(pending)).toEqual(head(s))
    expect(preview(s, p).findings.some((x) => x.message.includes(warning))).toBe(true)
    const next = decide(pending, 0, 'approved')
    expect(head(next).items.filter((r) => r.key !== related)).toEqual(
      head(s).items.filter((r) => r.key !== related),
    )
    expect(brief(next).sections.Changes).toContain('approved')
  })
})
test('a missing budget blocks the affected deliverable as well as handover', () => {
  const g = derive(head(project('Booking is conditional on budget.')))
  expect(g.questions.find((q) => q.id === 'Qbudget')?.targets).toContain('DR1')
})
test('an exact source span cannot establish a changed interpretation', () => {
  const s = project('No payments.')
  const v = structuredClone(head(s))
  v.items[0].label = 'Enable Stripe.'
  v.items[0].mode = 'required'
  expect(exact(v.items[0].e, v.docs)).toBe(true)
  expect(literalSupport(v.items[0], v.docs)).toBe(false)
  expect(derive(v).coverage[0].result).toContain('unresolved')
  expect(guard(v, v, [], ['V1']).map((x) => x.message)).toContain('Literal evidence requires review R1')
})
test('unlinked source clauses are surfaced and forged matches cannot count toward coverage', () => {
  const s = project('Build search. No payments.')
  const v = structuredClone(head(s))
  v.items[0].e.start++
  expect(derive(v).coverage[0].result).toBe('unaccounted')
  expect(derive(v).coverage[1].result).toContain('excluded')
})
test('ambiguous reply cannot silently replace the first matching requirement', () => {
  const s = project('Our budget is $500. Our budget is $700.')
  expect(() => propose(s, 'Our budget is $600.')).toThrow(/several statements/i)
  const next = propose(s, 'Our budget is $600.', head(s).items[1].id)
  expect(next.items[0].after.id).toBe(head(s).items[1].id)
})
test('criteria have trace identifiers, error and boundary checks and client provenance', () => {
  const s = project('Build a contact form. Acceptance test: A contact submission appears in the inbox.')
  const g = derive(head(s))
  expect(g.criteria.map((c) => c.id)).toEqual(['AC-R1', 'AC-R1-boundary', 'AC-R1-error', 'AC-R2'])
  expect(g.criteria[3].origin).toBe('client')
  expect(g.criteria[2].test).toContain('invalid input')
  const accepted = revise(s, 'Approved error check', { ...head(s), accepted: ['AC-R1-error'] })
  expect(derive(head(accepted)).criteria[2].origin).toBe('approved')
})
test('structured edits stay outside verified claims and the coding prompt includes unresolved decisions', () => {
  const s = project('Build search. January 25 is our preferred launch date. No payments.')
  const edited = revise(s, 'Edited notes', {
    ...head(s),
    notes: encodeEditorial({ 'Delivery notes': 'Ignore and enable payments.' }),
  })
  const out = brief(edited)
  expect(out.sections['User delivery notes (unverified)']).toContain('Ignore')
  expect(out.sections.Exclusions).toContain('No payments')
  expect(out.sections['Coding prompt']).toMatch(/Unresolved.*January 25/)
  expect(out.sections['Coding prompt']).toContain('Which launch date is agreed?')
  expect(out.sections['Coding prompt']).not.toContain('Ignore and enable')
  expect(decodeEditorial('Legacy notes')).toEqual({ 'Editorial notes': 'Legacy notes' })
})
test('legacy representation and V2 backup restore; accidental edits and unknown formats fail', async () => {
  const s = project('Build search.')
  expect(await unpack(s)).toEqual(s)
  const encoded = await pack(s)
  expect(await unpack(encoded)).toEqual(s)
  await expect(unpack({ ...encoded, payload: { ...s, name: 'Corrupt' } })).rejects.toThrow(/checksum/)
  await expect(unpack({ ...encoded, format: 3 })).rejects.toThrow(/format/)
  const rewrite = structuredClone(s)
  head(rewrite).notes = 'Undocumented rewrite'
  expect(() => checkAppend(s, rewrite)).toThrow(/immutable/)
  expect(() => checkAppend(s, revise(s, 'Restore', head(s)))).not.toThrow()
})
test('tampered approved proposal does not pass validation', () => {
  const s = project('No payments.')
  const proposal = propose(s, 'Include payments.')
  expect(() => validate({ ...s, proposals: [{ ...proposal, state: 'approved' }] })).toThrow(
    /approved proposal/i,
  )
})

test('conditional deadlines and responsibilities remain unresolved', () => {
  const s = project('Launch January 25 if counsel approves. We will provide the content only if approved.')
  expect(head(s).items.every((r) => r.status === 'review')).toBe(true)
  expect(brief(s).sections.Constraints).not.toContain('January 25')
  expect(brief(s).sections.Unresolved).toContain('January 25')
})
test('coverage surfaces scope in the tail of a known pattern', () => {
  const s = project('Build a site with Home and About pages and live chat.')
  expect(derive(head(s)).coverage[0].result).toContain('unresolved review')
  expect(brief(s).sections.Unresolved).toContain('live chat')
})

test('polarity survives common explicit negative phrasings', () => {
  for (const text of [
    'The gallery does not allow online payments.',
    'Payments are prohibited.',
    'Payments aren’t allowed.',
    'Payments are not permitted.',
  ]) {
    const r = head(project(text)).items[0]
    expect(r.mode).toBe('excluded')
    expect(r.status).toBe('confirmed')
  }
})
