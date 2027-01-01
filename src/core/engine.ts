import {
  ProjectSession,
  VerifiedBrief,
  ClarificationQuestion,
  type Session,
  type R,
  type V,
  type Edge,
  type Doc,
  type Change,
  type Finding,
} from './contracts'
import { assessSources, coverageSpans, extract, exact, hostile, literalSupport, NoProjectScope, scopeStatementKey } from './evidence'
import { criteriaFor } from './acceptance'
import { clearChecklist, codingPrompt, decodeEditorial } from './handover'
import { askAbout } from './questions'
import { redactBriefData, redactPrivate } from './privacy'
import { suggestedTitle } from './language'
export const head = (s: Session) => s.versions.at(-1)!
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export function walk(id: string, edges: Edge[], seen = new Set<string>()) {
  for (const e of edges)
    if (e.from === id && !seen.has(e.to)) {
      seen.add(e.to)
      walk(e.to, edges, seen)
    }
  return [...seen]
}
export function validateGraph(ids: string[], edges: Edge[]) {
  const problems: string[] = []
  if (new Set(ids).size !== ids.length) problems.push('Duplicate ID')
  if (edges.some((e) => !ids.includes(e.from) || !ids.includes(e.to))) problems.push('Dangling dependency')
  if (ids.some((id) => walk(id, edges).includes(id))) problems.push('Dependency cycle')
  return problems
}
export function derive(v: V) {
  const scope = new Set(assessSources(v.docs).scope.map(c => c.id + ':' + c.end))
  const availableSpans = new Map(coverageSpans(v.docs, v.items).map((c) => [c.id + ':' + c.end, c]))
  const matchesSpan = (r: R) => {
    const c = availableSpans.get(r.e.clause + ':' + r.e.end)
    return Boolean(
      c &&
        r.e.exact &&
        r.e.doc === c.doc &&
        r.e.start === c.start &&
        r.e.end === c.end &&
        r.e.quote === c.quote,
    )
  }
  const items = v.items.map((r) =>
      r.status === 'confirmed' &&
      (!matchesSpan(r) || (r.e.semantic === 'literal rule' && !literalSupport(r, v.docs)))
        ? { ...r, status: 'review' as const }
        : r,
    ),
    edges: Edge[] = [],
    nodes: { id: string; label: string; type: string }[] = []
  const deliverables = items.filter(
    (r) => r.kind === 'feature' && !['excluded', 'optional', 'context'].includes(r.mode),
  )
  const criteria = criteriaFor({ ...v, items })
  const link = (from: string, to: string, type: Edge['type'], inferred = true) =>
    edges.push({ from, to, type, inferred })
  for (const r of items) nodes.push({ id: r.id, label: r.label, type: r.kind })
  for (const c of criteria) {
    nodes.push({ id: c.id, label: c.test, type: 'criterion' })
    link(c.requirement, c.id, 'supports')
  }
  nodes.push({ id: 'release', label: 'Project handover', type: 'deliverable' })
  for (const r of deliverables) {
    nodes.push({ id: 'D' + r.id, label: r.label, type: 'deliverable' })
    link(r.id, 'D' + r.id, 'supports')
    link('D' + r.id, 'release', 'depends on')
  }
  const budget = items.find((r) => r.key === 'budget')
  for (const r of items) {
    if (r.key === 'content')
      for (const d of deliverables.filter((d) => /menu|content|photo/i.test(d.label)))
        link(r.id, d.id, 'depends on')
    if (r.mode === 'conditional' && budget && budget !== r && /budget/i.test(r.label))
      link(budget.id, r.id, 'depends on', false)
    if (r.status === 'conflicting') {
      const other = items.find((o) => o.key === r.key && r.id < o.id)
      if (other) link(r.id, other.id, 'conflicts with')
    }
  }
  const decisions: { id: string; question: string; key: string; blocks: boolean; options: string[] }[] = []
  for (const r of items) {
    if (r.status === 'confirmed' && r.mode !== 'conditional') continue
    if (r.key.startsWith('other:') && !scope.has(r.e.clause + ':' + r.e.end)) continue
    if (r.status === 'review' && !/\b(?:except|unless|but|however|not sure|whether|unclear|undecided|if|might|which|who)\b|\?/.test(redactPrivate(r.e.quote).toLowerCase())) continue
    const decision = askAbout(r, budget)
    const existing = decisions.find(d => d.question === decision.question ||
      (r.status === 'conflicting' && d.key === r.key))
    if (existing) {
      link(existing.id, r.id, 'requires clarification')
      continue
    }
    decisions.push({ id: 'Q' + r.id, key: r.key, ...decision })
    link('Q' + r.id, r.id, 'requires clarification')
  }
  for (const [key, question] of [
    ['budget', 'What budget limit applies?'],
    ['date', 'What is the target delivery date?'],
  ])
    if (items.length && !items.some((r) => r.key === key))
      decisions.push({ id: 'Q' + key, key, question, blocks: true, options: [] })
  for (const d of decisions) {
    nodes.push({ id: d.id, label: d.question, type: 'decision' })
    if (d.blocks) link(d.id, 'release', 'blocks')
    if (d.key === 'budget')
      for (const r of deliverables)
        if (r.mode === 'conditional' && /budget/i.test(r.label)) link(d.id, r.id, 'blocks')
  }
  const questions = decisions
    .map((d) => {
      const down = walk(d.id, edges),
        targets = down.filter((id) => nodes.find((n) => n.id === id)?.type === 'deliverable')
      const why = targets.length
        ? 'Needed to agree scope for ' +
          targets.map((id) => nodes.find((n) => n.id === id)!.label).join(' • ')
        : 'Check whether this information changes scope before treating it as a requirement.'
      return ClarificationQuestion.parse({
        ...d,
        targets,
        rank:
          targets.length * 3 +
          Number(['budget', 'date'].includes(d.key)) * 2 +
          Number(d.question.startsWith('Which statement')) * 5,
        why,
        options: d.options,
      })
    })
    .sort((a, b) => b.rank - a.rank || a.id.localeCompare(b.id, undefined, { numeric: true }))
  const ds = nodes
    .filter((n) => n.type === 'deliverable')
    .map((n) => ({ ...n, blockers: questions.filter((q) => q.targets.includes(n.id)).map((q) => q.id) }))
  const coverage = [...availableSpans.values()].map((clause) => {
    const eligible = scope.has(clause.id + ':' + clause.end)
    const match = items.filter((r) => r.e.clause === clause.id && matchesSpan(r))
    if (!match.length && eligible) {
      const duplicate = items.find(r => r.status === 'confirmed' && r.e.semantic === 'literal rule' &&
        matchesSpan(r) && (r.e.quote === clause.quote || (redactPrivate(r.e.quote) === r.e.quote &&
          redactPrivate(clause.quote) === clause.quote && scopeStatementKey(r.e.quote) === scopeStatementKey(clause.quote))))
      if (duplicate) return { clause, requirements: [duplicate.id], result: 'duplicate scope · already linked' }
    }
    return {
      clause,
      requirements: match.map((r) => r.id),
      result:
        match
          .map((r) =>
            r.status === 'confirmed'
              ? 'confirmed ' + r.mode + ' (' + r.e.semantic + ')'
              : 'unresolved ' + r.status,
          )
          .join(', ') || (eligible ? 'unaccounted' : 'informational · outside project scope'),
    }
  })
  return {
    nodes,
    edges,
    questions,
    criteria,
    coverage,
    readiness: { ready: ds.filter((d) => !d.blockers.length).length, total: ds.length, deliverables: ds },
  }
}
export function guard(old: V, v: V, allowed: string[], versions: string[]): Finding[] {
  const issues: Finding[] = []
  const note = (message: string, warn = false) =>
    issues.push({ message, severity: warn ? 'warning' : 'block' })
  const { nodes, edges } = derive(v)
  validateGraph(
    nodes.map((n) => n.id),
    edges,
  ).forEach((m) => note(m))
  for (const d of old.docs) if (!v.docs.some((o) => same(o, d))) note('Source mutation')
  const ids = new Set(v.items.map((r) => r.id))
  if (ids.size !== v.items.length) note('Duplicate requirement ID')
  for (const r of v.items) {
    if (!versions.includes(r.e.version)) note('Invalid version ' + r.id)
    if (!r.e.exact || !exact(r.e, v.docs)) note('Invalid citation ' + r.id)
    if (r.status === 'confirmed' && (!['literal rule', 'human'].includes(r.e.semantic) || hostile(r.e.quote)))
      note('Unverified confirmation ' + r.id)
    if (r.e.semantic === 'literal rule' && r.status === 'confirmed' && !literalSupport(r, v.docs))
      note('Literal evidence requires review ' + r.id, true)
    if (r.status === 'conflicting') note('Contradiction ' + r.key, true)
    if (!old.items.some((t) => t.id === r.id) && !allowed.includes(r.id))
      note('Unauthorized addition ' + r.id)
  }
  for (const r of old.items) {
    const b = v.items.find((i) => i.id === r.id)
    if (same(r, b)) continue
    if (!allowed.includes(r.id)) note('Unrelated or unauthorized edit ' + r.id)
    if (!b) {
      note('Missing requirement ' + r.id)
      continue
    }
    if (r.mode === 'excluded' && b.mode !== 'excluded') note('Exclusion removed ' + r.id, true)
    if (r.mode === 'conditional' && b.mode === 'required') note('Condition removed ' + r.id, true)
    if (r.status === 'confirmed' && b.status !== 'confirmed') note('Decision reopened ' + r.id, true)
    if (r.kind === 'constraint' && r.label !== b.label) note('Constraint changed ' + r.id, true)
  }
  return issues
}
export function create(docs: Doc[], name: string, ai?: unknown, mode = 'Local rules') {
  const items = extract(docs, 'V1', 0, ai)
  if (!items.length) throw new NoProjectScope(assessSources(docs).intent)
  return validate({
    id: crypto.randomUUID(),
    schema: 1,
    rev: 0,
    name:
      (/^(?:web|website|project|untitled(?: request)?)?$/i.test(name.trim()) ? suggestedTitle(items.map(r => ({ ...r, e: { ...r.e, quote: redactPrivate(r.e.quote) } }))) : '') ||
      name.trim() ||
      'Untitled request',
    mode,
    versions: [{ id: 'V1', docs, items, reason: 'Initial source', notes: '', accepted: [] }],
    proposals: [],
  })
}
export function validate(raw: unknown) {
  const s = ProjectSession.parse(raw)
  if (s.proposals.some((p) => !s.versions.some((v) => v.id === p.base))) throw Error('Unknown base version')
  if (s.versions.length > 100 || s.proposals.length > 200)
    throw Error('Project history limit reached. Export a backup.')
  for (const [i, v] of s.versions.entries()) {
    const criterionIds = new Set(criteriaFor(v).map((c) => c.id))
    if (
      new Set(v.accepted).size !== v.accepted.length ||
      v.accepted.some((id) => !criterionIds.has(id) && !v.items.some((r) => id === 'AC-' + r.id))
    )
      throw Error('Invalid criterion approval history')
    for (const r of v.items) {
      const origin = s.versions.find((previous) => previous.id === r.e.version)
      if (!origin || !exact(r.e, origin.docs)) throw Error('Evidence missing from originating version')
    }
    if (
      v.id !== 'V' + (i + 1) ||
      guard(
        v,
        v,
        [],
        s.versions.slice(0, i + 1).map((x) => x.id),
      ).some((g) => g.severity === 'block')
    )
      throw Error('Invalid stored version')
  }
  for (const proposal of s.proposals) {
    const base = s.versions.find((v) => v.id === proposal.base)!
    const docs = [...base.docs, ...proposal.docs]
    if (
      new Set(docs.map((d) => d.id)).size !== docs.length ||
      proposal.items.some(
        ({ after }) =>
          !after.e.exact || !exact(after.e, docs) || after.e.version !== 'V' + (Number(base.id.slice(1)) + 1),
      )
    )
      throw Error('Invalid proposal evidence')
    if (proposal.state === 'approved') {
      const next = s.versions[s.versions.indexOf(base) + 1]
      if (!next || proposal.items.some(({ after }) => !next.items.some((r) => same(r, after))))
        throw Error('Approved proposal does not match its version')
    }
  }
  return s
}
export function propose(
  s: Session,
  text: string,
  target?: string,
  sourceId: string = crypto.randomUUID(),
): Change {
  const v = head(s),
    version = 'V' + (s.versions.length + 1)
  const docs: Doc[] = [{ id: sourceId, name: 'Client reply ' + version, text, origin: 'text' }]
  const incoming = extract(
    docs,
    version,
    Math.max(...s.versions.flatMap((v) => v.items.map((r) => Number(r.id.slice(1))))),
    undefined,
    false,
    true,
  )
  if (!incoming.length) throw new NoProjectScope(assessSources(docs, true).intent)
  const items: Change['items'] = incoming.map((r) => {
    const matches = v.items.filter((t) => t.key === r.key)
    const explicit = incoming.length === 1 ? v.items.find((t) => t.id === target) : undefined
    if (matches.length > 1 && !matches.includes(explicit!))
      throw Error('Several statements match this reply. Select the specific requirement to update.')
    const existing = (explicit && matches.includes(explicit) ? explicit : matches[0]) ?? explicit
    if (!existing) return { after: r, action: 'add' }
    // A date or owner reply may name the decision more specifically than the original.
    const sameDecision = ['schedule:', 'owner:'].some(
      (prefix) =>
        r.key.startsWith(prefix) &&
        existing.key.startsWith(prefix) &&
        (existing.key.slice(prefix.length).includes(r.key.slice(prefix.length)) ||
          r.key.slice(prefix.length).includes(existing.key.slice(prefix.length))),
    )
    if (existing.key !== r.key && !sameDecision) {
      r.status = 'review'
      r.e.semantic = 'review'
      r.key = existing.key
    }
    return {
      after: { ...r, id: existing.id },
      action:
        r.mode === 'excluded'
          ? 'remove'
          : existing.mode === 'excluded'
            ? 'conflict'
            : /correction|instead/i.test(text)
              ? 'correct'
              : 'modify',
    }
  })
  return { base: v.id, docs, items, state: 'pending' }
}
export function preview(s: Session, p: Change) {
  const old = head(s)
  if (p.base !== old.id) throw Error('Stale proposal. Reopen the current version.')
  const updates = p.items.map((i) => i.after)
  const items = old.items
    .map((r) => updates.find((u) => u.id === r.id) ?? r)
    .concat(updates.filter((u) => !old.items.some((r) => r.id === u.id)))
  const v = {
    ...old,
    id: 'V' + (s.versions.length + 1),
    reason: p.items.map((i) => i.action + ' ' + i.after.id).join(', '),
    docs: [...old.docs, ...p.docs],
    items,
    notes: clearChecklist(
      old.notes,
      updates.map((r) => r.id),
    ),
    accepted: old.accepted.filter(
      (id) => !updates.some((u) => id === 'AC-' + u.id || id.startsWith('AC-' + u.id + '-')),
    ),
  }
  const findings = guard(
    old,
    v,
    updates.map((u) => u.id),
    [...s.versions.map((o) => o.id), v.id],
  )
  for (const r of updates)
    if (r.status === 'confirmed' && r.e.semantic === 'literal rule' && !literalSupport(r, v.docs))
      findings.push({ severity: 'block', message: 'Review unsupported interpretation ' + r.id })
  if (new Set(updates.map((r) => r.id)).size !== updates.length)
    findings.push({ severity: 'block', message: 'Multiple edits to one requirement. Split the reply.' })
  const graph = derive(v)
  return { v, findings, impact: [...new Set(updates.flatMap((r) => walk(r.id, graph.edges)))] }
}
export function decide(s: Session, index: number, state: 'approved' | 'rejected' | 'deferred') {
  const p = s.proposals[index]
  if (!p || !['pending', 'deferred'].includes(p.state)) throw Error('Already decided')
  const versions = s.versions.slice()
  if (state === 'approved') {
    const { v, findings } = preview(s, p)
    if (findings.some((f) => f.severity === 'block')) throw Error('Blocked by integrity checks')
    versions.push(v)
  }
  return validate({
    ...s,
    versions,
    proposals: s.proposals.map((v, i) => (i === index ? { ...v, state } : v)),
  })
}
export function revise(s: Session, reason: string, v: V) {
  return validate({ ...s, versions: [...s.versions, { ...v, id: 'V' + (s.versions.length + 1), reason }] })
}
export function reviewEvidence(s: Session, id: string, mediaCompared = false) {
  const v = head(s)
  const r = v.items.find((item) => item.id === id)
  if (
    !r ||
    ['conflicting', 'missing', 'unclear'].includes(r.status) ||
    hostile(r.e.quote) ||
    hostile(r.label) ||
    !exact(r.e, v.docs) ||
    (r.status !== 'confirmed' && !assessSources(v.docs, true).scope.some(c =>
      c.id === r.e.clause && c.end === r.e.end))
  )
    throw Error('Resolve this evidence through a client clarification.')
  const transcript = v.docs.find((d) => d.id === r.e.doc)?.origin === 'transcript'
  if (transcript && r.status !== 'confirmed' && !mediaCompared)
    throw Error('Compare the transcript with the original media first.')
  return revise(s, 'Manual review ' + r.id, {
    ...v,
    notes: clearChecklist(v.notes, [id]),
    accepted: v.accepted.filter((cid) => cid !== 'AC-' + id && !cid.startsWith('AC-' + id + '-')),
    items: v.items.map((item) =>
      item.id !== id
        ? item
        : {
            ...r,
            status: r.status === 'confirmed' ? 'review' : 'confirmed',
            e: { ...r.e, semantic: 'human' },
          },
    ),
  })
}
export function brief(s: Session) {
  const v = head(s),
    g = derive(v)
  const lines = (rs: R[]) => rs.map((r) => r.id + ' • ' + r.label).join('\n') || 'None recorded'
  const unsupported = new Set(
    v.items
      .filter(
        (r) => r.status === 'confirmed' && r.e.semantic === 'literal rule' && !literalSupport(r, v.docs),
      )
      .map((r) => r.id),
  )
  const confirmed = v.items.filter((r) => r.status === 'confirmed' && !unsupported.has(r.id))
  const open = s.proposals.filter((p) => ['pending', 'deferred'].includes(p.state))
  const sections: Record<string, string> = {
    Overview: lines(confirmed.filter((r) => r.kind === 'objective')),
    Required: lines(confirmed.filter((r) => r.mode === 'required' && r.kind === 'feature')),
    Exclusions: lines(confirmed.filter((r) => r.mode === 'excluded')),
    Conditions: lines(confirmed.filter((r) => r.mode === 'conditional')),
    Optional: lines(confirmed.filter((r) => r.mode === 'optional')),
    Constraints: lines(confirmed.filter((r) => r.kind === 'constraint' && r.mode === 'required')),
    Responsibilities: confirmed
      .filter((r) => ['client', 'developer'].includes(r.kind))
      .map((r) => r.kind + ' • ' + r.label)
      .join('\n'),
    Deliverables: g.readiness.deliverables
      .filter(
        (d) => d.id === 'release' || confirmed.some((r) => 'D' + r.id === d.id && r.mode === 'required'),
      )
      .map((d) => d.label + ' • ' + (d.blockers.join(', ') || 'specified'))
      .join('\n'),
    Unresolved: lines(v.items.filter((r) => r.status !== 'confirmed' || unsupported.has(r.id))),
    Contradictions: lines(v.items.filter((r) => r.status === 'conflicting')),
    Questions: g.questions.map((q) => q.question).join('\n'),
    Changes: s.proposals
      .map(
        (p) =>
          p.base +
          ' • ' +
          p.state +
          ' • ' +
          p.items.map((i) => i.action + ' ' + i.after.id + ' ' + i.after.label).join(' / '),
      )
      .join('\n'),
    Criteria: g.criteria
      .filter((c) => !unsupported.has(c.requirement))
      .map((c) => c.id + ' • ' + c.origin + ' • ' + c.requirement + ' ' + c.test)
      .join('\n'),
    Traceability: v.items
      .map(
        (r) =>
          r.id +
          ' ' +
          r.e.version +
          ' ' +
          v.docs.find((d) => d.id === r.e.doc)?.name +
          ' [' +
          r.e.start +
          ', ' +
          r.e.end +
          ') ' +
          r.e.quote,
      )
      .join('\n'),
    History: s.versions.map((t) => t.id + ' ' + t.reason).join('\n'),
    Readiness:
      g.readiness.ready +
      ' of ' +
      g.readiness.total +
      ' deliverables have no known blockers. This does not authorize work.',
    'Evidence coverage': g.coverage
      .map((c) => c.clause.id + ' • ' + c.result + ': ' + c.clause.quote)
      .join('\n'),
    'Analysis source': s.mode,
    ...Object.fromEntries(
      Object.entries(decodeEditorial(v.notes)).map(([k, text]) => [
        'User ' + k.toLowerCase() + ' (unverified)',
        text,
      ]),
    ),
  }
  sections['Coding prompt'] = codingPrompt(v.id, sections)
  const order = [
    'Overview',
    'Readiness',
    'Unresolved',
    'Required',
    'Conditions',
    'Exclusions',
    'Deliverables',
    'Constraints',
    'Responsibilities',
    'Questions',
    'Criteria',
    'Traceability',
  ]
  return VerifiedBrief.parse(redactBriefData({
    title:
      s.name +
      ' — ' +
      (unsupported.size ||
      g.questions.length ||
      open.length ||
      g.coverage.some((c) => c.result === 'unaccounted')
        ? 'Review required'
        : 'Scope draft'),
    version: v.id,
    sections: Object.fromEntries(
      [...order, ...Object.keys(sections).filter((key) => !order.includes(key))].map((key) => [
        key,
        sections[key],
      ]),
    ),
    requirements: v.items.map((r) =>
      unsupported.has(r.id) ? { ...r, status: 'review', e: { ...r.e, semantic: 'review' } } : r,
    ),
    criteria: g.criteria,
    coverage: g.coverage,
    readiness: g.readiness,
  }))
}
