import { describe, expect, test } from 'vitest'
import { create, head, derive, brief, revise } from '../../src/core/engine'
import { approveCheck, recordPassedCheck, briefDocument } from '../../src/core/briefDocument'
import { partner, SampleLibrary, TemplateLibrary } from '../../src/partner'
import { detectIndustry, contextualQuestion } from '../../src/partner/industry'
import { samplePrefix, sampleSourceName } from '../../src/partner/sampleSource'
import { savedExportBrief } from '../../src/partner/savedBriefExports'
import { scoreDevelopmentObservations } from '../../src/partner/evaluationInput'
import { evaluate } from '../../src/core/evaluate'

const project = (text: string, name = 'Fictional project') => create([
  { id: 'd1', name: 'Client request', text, origin: 'text' },
], name)

describe('live partner integration', () => {
  test('registry rejects normalized duplicate names and pairs', () => {
    const [sample] = partner.samples
    const [template] = partner.templates
    expect(SampleLibrary.safeParse([sample, {...sample, name: ' ' + sample.name.toUpperCase()}]).success).toBe(false)
    expect(TemplateLibrary.safeParse([template, {...template, industry: template.industry.toUpperCase()}]).success).toBe(false)
    expect(Object.isFrozen(partner.samples[0])).toBe(true)
  })
  test('sources remember known samples but not similarly named imported files', () => {
    const name = samplePrefix + partner.samples[0].name
    const doc = { id: 'd1', name, text: partner.samples[0].text, origin: 'text' as const }
    expect(sampleSourceName(doc)).toBe(partner.samples[0].name)
    expect(sampleSourceName({...doc, origin: 'parsed'})).toBe('')
    expect(sampleSourceName({...doc, name: samplePrefix + 'unknown'})).toBe('')
  })
  test.each([
    ['Build a restaurant website.', 'restaurant'],
    ['Build an online shop.', 'retail'],
    ['Build a school website.', 'education'],
    ['Build a clinic website.', 'healthcare'],
    ['Build a portfolio website.', 'portfolio'],
    ['Build a portfolio website. No online store.', 'portfolio'],
    ['Build a gallery.', 'general'],
    ['Build a portfolio for a clinic.', 'general'],
  ])('detects context conservatively: %s', (request, industry) => {
    expect(detectIndustry(head(project(request)))).toBe(industry)
  })
  test('template suggestion preserves canonical IDs, rank, targets, options and question order', () => {
    const session = project('Build a restaurant website. We have not decided who will provide menu photographs and content.')
    const v = head(session)
    const graph = derive(v)
    const snapshot = structuredClone(graph)
    const budget = graph.questions.find(q => q.id === 'Qbudget')!
    expect(contextualQuestion(budget, v, 'restaurant')).toBe('What is the approved project budget?')
    expect(contextualQuestion(budget, v, 'portfolio')).toBe('What is the approved project budget?')
    expect(contextualQuestion(budget, v, 'general')).toBeUndefined()
    expect(graph).toEqual(snapshot)
    expect(derive(v).questions).toEqual(snapshot.questions)
    const draft = partner.messageFormatter(graph.questions, 'email')
    let index = -1
    for (const q of graph.questions) {
      expect(draft.indexOf(q.question)).toBeGreaterThan(index)
      index = draft.indexOf(q.question)
    }
    expect(draft).not.toContain('What is the approved project budget?')
  })
  test('confirmed budget and conditional/excluded scope cannot be promoted to new decisions', () => {
    const session = project('Build a restaurant website. Our budget is ₹25,000. Include table booking only if it fits the budget. No online payments.')
    const v = head(session)
    const graph = derive(v)
    expect(graph.questions.some(q => q.id === 'Qbudget')).toBe(false)
    for (const q of graph.questions) {
      const r = v.items.find(item => 'Q' + item.id === q.id)
      if (r?.mode === 'conditional' || r?.mode === 'excluded')
        expect(contextualQuestion(q, v, 'restaurant')).toBeUndefined()
    }
    expect(graph.questions.map(q => q.id)).toEqual([...new Set(graph.questions.map(q => q.id))])
  })
  test('export uses saved approval and recorded results, including rollback', () => {
    const initial = project('Build a client portal. Our budget is $500. Launch January 10.')
    const criterion = derive(head(initial)).criteria[0]
    const approved = approveCheck(initial, criterion.id)
    const recorded = recordPassedCheck(approved, criterion.id)
    const restored = revise(recorded, 'Restored V1', head(initial))
    for (const [s, result] of [[initial, 'No result recorded'], [approved, 'No result recorded'], [recorded, 'Passed · recorded'], [restored, 'No result recorded']] as const) {
      const data = brief(s), paper = briefDocument(s, data)
      const snapshot = structuredClone(data)
      const compiled = savedExportBrief(data, paper)
      expect(compiled.sections['Saved brief status']).toBe(paper.status)
      expect(compiled.sections['Recorded completion results']).toContain(result)
      expect(partner.markdownExport(compiled)).toContain(result)
      expect(partner.textExport(compiled)).toContain(result)
      expect(data).toEqual(snapshot)
    }
    expect(head(initial).id).toBe('V1')
    expect(head(restored).id).toBe('V4')
  })
})

const gold = {
  id: 'fictional-test-only', split: 'development', request: 'Build a search form.',
  requirements: ['search'], decisions: [], expectedChanges: [], regressions: [],
}
const offline = {
  requirements: ['search'], decisions: [], changes: [], regressions: [],
  quoteValid: [true], confirmedSupported: [true], semanticErrors: [false], covered: [true], relevant: [],
}

describe('evaluation station input', () => {
  test('computes actual core scores from supplied observations, preserving zero and null', () => {
    const result = scoreDevelopmentObservations([{gold, offline}])
    expect(result).toEqual([evaluate(gold, offline)])
    expect(result[0]).toMatchObject({requirementsF1: 1, unrelated: 0, relevance: null, unsupported: 0})
  })
  test.each([{input: []}, {input: [gold]}, {input: [{gold, metrics: {requirementsF1: 1}}]}])('rejects absent or precomputed-only observations', ({input}) => {
    expect(() => scoreDevelopmentObservations(input)).toThrow()
  })
  test('rejects held-out and duplicate cases', () => {
    expect(() => scoreDevelopmentObservations([{gold: {...gold, split: 'held-out'}, offline}])).toThrow(/held-out/i)
    expect(() => scoreDevelopmentObservations([{gold, offline}, {gold, offline}])).toThrow(/unique/i)
  })
})
