import { redactBriefData } from './privacy'
import type { R, Session } from './contracts'
import { brief, derive, head, revise } from './engine'
import { checklistRecords, recordChecklist } from './handover'
import { analysisMode } from './analysisMode'

export type SavedBrief = ReturnType<typeof brief>
type DocumentSection = { id: string; heading: string; rows: string[] }
type ChecklistItem = SavedBrief['criteria'][number] & {
  requirementName: string
  approval: string
  result: 'Passed · recorded' | 'No result recorded'
}

const approvedReason = (name: string) => 'Recorded project brief approval for ' + name
export function requirementName(r: R) {
  if (r.kind === 'objective') return 'Project objective'
  if (r.mode === 'excluded' && r.key === 'payment') return 'Online payments'
  if (r.key === 'menu') return 'Digital menu'
  if (r.key === 'budget') return 'Project budget'
  if (r.key === 'date') return 'Delivery timeline'
  return r.label
}

export function approvalLabel(origin: SavedBrief['criteria'][number]['origin']) {
  if (origin === 'approved') return 'Approved in project'
  if (origin === 'client') return 'Client-supplied'
  return 'Proposed'
}

export function groupedEvidence(data: SavedBrief, docs: ReturnType<typeof head>['docs']) {
  type EvidenceEntry = { id: string; name: string; status: string; reference: R['e'] }
  const byQuote = new Map<string, { quote: string; sources: string[]; requirements: EvidenceEntry[] }>()
  const byDocument = new Map(docs.map((d) => [d.id, d.name.split(' • SHA256 ')[0]]))
  for (const requirement of data.requirements) {
    const { e } = requirement
    const exact = data.coverage.some(
      (row) =>
        row.clause.doc === e.doc &&
        row.clause.start === e.start &&
        row.clause.end === e.end &&
        row.clause.quote === e.quote &&
        row.requirements.includes(requirement.id),
    )
    const status = !exact
      ? 'Source match needs review'
      : requirement.status === 'confirmed'
        ? 'Verified against source'
        : e.semantic === 'transcript'
          ? 'Transcript match · interpretation needs review'
          : 'Source matched · interpretation needs review'
    const group = byQuote.get(e.quote) ?? { quote: e.quote, sources: [], requirements: [] }
    const source = byDocument.get(e.doc) ?? 'Source document'
    if (!group.sources.includes(source)) group.sources.push(source)
    group.requirements.push({ id: requirement.id, name: requirementName(requirement), status, reference: e })
    byQuote.set(e.quote, group)
  }
  return [...byQuote.values()]
}

export function briefDocument(session: Session, data = brief(session)) {
  const version = head(session)
  const records = checklistRecords(version.notes)
  const requirements = new Map(data.requirements.map((r) => [r.id, r]))
  const evidence = groupedEvidence(data, version.docs)
  const checklist: ChecklistItem[] = data.criteria.flatMap((c) => {
    const requirement = requirements.get(c.requirement)
    if (!requirement) return []
    const recorded = records[c.id]
    return [
      {
        ...c,
        requirementName: requirementName(requirement),
        approval: approvalLabel(c.origin),
        result:
          c.origin === 'approved' && (recorded === 'current-passed' || recorded === 'earlier-passed')
            ? 'Passed · recorded'
            : 'No result recorded',
      },
    ]
  })
  const changes = session.proposals.filter((p) => p.state === 'pending' || p.state === 'deferred')
  const unverified = data.requirements.filter((r) => r.status !== 'confirmed')
  const unmatched = data.coverage.filter((c) => c.result === 'unaccounted').length
  const decisions = data.sections.Questions.split('\n').filter(Boolean)
  const approvalReady = !decisions.length && !changes.length && !unverified.length && !unmatched
  const status =
    approvalReady && version.reason === approvedReason(session.name) ? 'Approved brief' : 'Draft brief'
  const limitations = [
    ...(changes.length
      ? [
          changes.length +
            ' pending or deferred change ' +
            (changes.length === 1 ? 'proposal' : 'proposals') +
            ' require review.',
        ]
      : []),
    ...(unmatched
      ? [
          unmatched +
            ' source ' +
            (unmatched === 1 ? 'passage still needs' : 'passages still need') +
            ' a coverage review. See the developer evidence export.',
        ]
      : []),
  ]
  const rows = (key: string) =>
    (data.sections[key] ?? '')
      .split('\n')
      .filter((line) => line && line !== 'None recorded')
      .map((line) => line.replace(/^R\d+\s•\s/, ''))
  const confirmed = (filter: (r: R) => boolean) =>
    data.requirements.filter((r) => r.status === 'confirmed' && filter(r))
  const features = confirmed((r) => r.kind === 'feature' && r.mode === 'required')
  const sections: DocumentSection[] = [
    {
      id: 'Overview',
      heading: 'Project overview',
      rows: rows('Overview').length ? rows('Overview') : features.slice(0, 1).map((r) => r.label),
    },
    { id: 'Required', heading: 'Confirmed requirements', rows: features.map((r) => r.label) },
    {
      id: 'Deliverables',
      heading: 'Deliverables',
      rows: data.readiness.deliverables
        .filter((d) => features.some((r) => 'D' + r.id === d.id))
        .map((d) => d.label + (d.blockers.length ? ' · Open decisions affect delivery' : '')),
    },
    { id: 'Constraints', heading: 'Budget and timeline', rows: rows('Constraints') },
    { id: 'Conditions', heading: 'Conditional features', rows: rows('Conditions') },
    {
      id: 'Exclusions',
      heading: 'Out-of-scope items',
      rows: [...rows('Exclusions'), ...rows('Optional').map((option) => 'Optional · ' + option)],
    },
    {
      id: 'Responsibilities',
      heading: 'Client and developer responsibilities',
      rows: rows('Responsibilities').map((r) =>
        r.replace(/^client • /, 'Client · ').replace(/^developer • /, 'Developer · '),
      ),
    },
    {
      id: 'Questions',
      heading: 'Decisions still needed',
      rows: [
        ...decisions,
        ...unverified
          .filter((r) => !decisions.some((q) => q.includes(r.label)))
          .map(
            (r) =>
              r.label + ' · ' + (r.status === 'conflicting' ? 'Conflicting instructions' : 'Needs review'),
          ),
        ...limitations,
      ],
    },
    ...Object.keys(data.sections)
      .filter((k) => k.startsWith('User '))
      .map((k) => ({ id: k, heading: k, rows: rows(k) })),
    {
      id: 'Criteria',
      heading: 'Project completion checklist',
      rows: checklist.map(
        (check) => check.requirementName + ' · ' + check.approval + ' · ' + check.result + '\n' + check.test,
      ),
    },
    {
      id: 'Evidence',
      heading: 'Requirement evidence',
      rows: evidence.map(
        (group) =>
          group.requirements
            .map((r) => (r.name === group.quote ? r.status : r.name + ' · ' + r.status))
            .join('\n') +
          '\n“' +
          group.quote +
          '”\n' +
          group.sources.join(' · '),
      ),
    },
  ]
  return redactBriefData({
    title: session.name,
    version: version.id,
    status,
    approvalReady,
    analysis: analysisMode(session.mode).label,
    readiness: data.sections.Readiness,
    openDecisions: decisions.length,
    sections: sections.filter((s) => s.rows.length),
    checklist,
    evidence,
  })
}

export function approveBrief(session: Session) {
  const document = briefDocument(session)
  if (!document.approvalReady || document.status === 'Approved brief')
    throw Error('Resolve open scope decisions before recording brief approval.')
  return revise(session, approvedReason(session.name), head(session))
}

export function approveCheck(session: Session, id: string) {
  const version = head(session)
  if (
    !derive(version).criteria.some((c) => c.id === id && (c.origin === 'proposed' || c.origin === 'client'))
  )
    throw Error('This check is no longer proposed.')
  return revise(session, 'Approved ' + id, {
    ...version,
    accepted: [...version.accepted, id],
    notes: recordChecklist(version.notes, id, 'current'),
  })
}

export function recordPassedCheck(session: Session, id: string) {
  const version = head(session)
  const check = derive(version).criteria.find((c) => c.id === id)
  if (check?.origin !== 'approved') throw Error('Approve the check before recording a passing result.')
  const state = checklistRecords(version.notes)[id]
  if (state?.endsWith('-passed')) throw Error('A passing result is already recorded.')
  return revise(session, 'Recorded passing result for ' + id, {
    ...version,
    notes: recordChecklist(version.notes, id, state === 'current' ? 'current-passed' : 'earlier-passed'),
  })
}

export function developerSpecification(
  session: Session,
  data = brief(session),
  document = briefDocument(session, data),
) {
  const version = head(session)
  return redactBriefData({
    formatVersion: 1,
    project: {
      title: session.name,
      revision: version.id,
      status: document.status,
      processingMode: session.mode,
    },
    sections: document.sections.map(({ id, heading, rows }) => ({ id, heading, entries: rows })),
    requirements: data.requirements,
    decisions: derive(version).questions,
    completionChecklist: document.checklist,
    requirementEvidence: document.evidence,
    coverage: data.coverage,
    readiness: data.readiness,
    changeProposals: session.proposals,
    versionHistory: session.versions.map((v) => ({ id: v.id, reason: v.reason })),
  })
}
