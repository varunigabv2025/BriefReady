import { describe, expect, test } from 'vitest'
import { create, head, derive, brief, revise } from '../../src/core/engine'
import { approveBrief, approveCheck, recordPassedCheck, briefDocument, developerSpecification } from '../../src/core/briefDocument'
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
  test.each([
    ['restaurant', 'Build a restaurant website. Who will provide and maintain the menu, prices and food photographs? No prices on the website.'],
    ['restaurant', 'Build a restaurant website. Who will provide and maintain the menu, prices and food photographs? Please exclude pricing.'],
    ['healthcare', 'Build a website for a dentist. We have not decided who will provide photographs and content.'],
  ] as const)('keeps the canonical content decision when %s wording would expand its scope', (industry, request) => {
    const version = head(project(request))
    const graph = derive(version)
    const content = graph.questions.find(q => q.question === 'Who supplies the photographs and content?')!
    const snapshot = structuredClone(graph.questions)
    expect(content).toBeDefined()
    if (industry === 'restaurant') expect(version.items.some(r => r.mode === 'excluded')).toBe(true)
    expect(contextualQuestion(content, version, industry)).toBeUndefined()
    expect(graph.questions).toEqual(snapshot)
    expect(derive(version).questions).toEqual(snapshot)
    expect(partner.messageFormatter(graph.questions, 'whatsapp')).toContain(content.question)
  })
  test('still offers contextual wording supported by the current source', () => {
    const version = head(project('Build a restaurant website. Who will provide and maintain the menu, prices and food photographs?'))
    const content = derive(version).questions.find(q => q.question === 'Who supplies the photographs and content?')!
    expect(contextualQuestion(content, version, 'restaurant')).toBe('Who will provide and maintain the menu, prices and food photographs?')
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
  test('Markdown and text titles agree with the ivory brief and JSON after approval and rollback', () => {
    const initial = project('Build a client portal. Our budget is $500. Launch January 10.', 'Client portal')
    const approvedBrief = approveBrief(initial)
    const restored = revise(approvedBrief, 'Restored V1', head(initial))
    for (const [session, status] of [[initial, 'Draft brief'], [approvedBrief, 'Approved brief'], [restored, 'Draft brief']] as const) {
      const data = brief(session)
      const paper = briefDocument(session, data)
      const previousTitle = data.title
      const exported = savedExportBrief(data, paper)
      const title = 'Client portal · ' + status
      expect(developerSpecification(session, data, paper).project.status).toBe(status)
      expect(partner.markdownExport(exported).split('\n')[0]).toBe('# ' + title)
      expect(partner.textExport(exported).split('\n')[1]).toBe(title)
      expect(data.title).toBe(previousTitle)
    }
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
  test.each([
    [' ', 'gold', 'requirements'],
    ['\u200b', 'offline', 'requirements'],
    [42, 'offline', 'decisions'],
    ['line\nbreak', 'gold', 'expectedChanges'],
    ['\tleading', 'gold', 'decisions'],
    ['punctuation\u0000', 'offline', 'changes'],
    ['?!', 'gold', 'regressions'],
    ['extra ', 'offline', 'regressions'],
  ])('rejects malformed label %j in %s.%s', (value, source, field) => {
    const row = {gold, offline}
    const malformed = {...row, [source]: {...row[source as keyof typeof row], [field]: [value]}}
    expect(() => scoreDevelopmentObservations([malformed])).toThrow(`Invalid labels in case 1 (${source}.${field})`)
  })
  test('rejects repeated change labels and rejects a whole import when a later case is malformed', () => {
    expect(() => scoreDevelopmentObservations([{gold, offline: {...offline, changes: ['new change', 'new change']}}]))
      .toThrow('Invalid labels in case 1 (offline.changes)')
    expect(() => scoreDevelopmentObservations([{gold, offline}, {
      gold: {...gold, id: 'second-case', request: 'Build an archive.', requirements: [' ']},
      offline: {...offline, requirements: [' ']},
    }])).toThrow('Invalid labels in case 2 (gold.requirements)')
  })
  test('keeps empty sets unavailable and computes exact scores for valid multilingual labels', () => {
    const [result] = scoreDevelopmentObservations([{
      gold: {...gold, requirements: ['search', 'தமிழ் மெனு']},
      offline: {...offline, requirements: ['search', 'menu:download']},
    }])
    expect(result).toMatchObject({
      requirementsPrecision: 0.5, requirementsRecall: 0.5, requirementsF1: 0.5,
      decisionsPrecision: null, decisionsRecall: null, decisionsF1: null, correctUpdates: null,
    })
  })
})
