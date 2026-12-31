import {
  brief,
  decide,
  derive,
  guard,
  head,
  preview,
  propose,
  reviewEvidence,
  validateGraph,
} from '../src/core/engine'
import { exact } from '../src/core/evidence'
import type { Session } from '../src/core/contracts'

export const engineNames = [
  'EvidenceLock',
  'ScopeGraph',
  'SmartClarify',
  'ClarifyLoop',
  'ScopeGuard',
  'AcceptanceForge',
  'Verified Handover Pack',
] as const
type Engine = (typeof engineNames)[number]
export type Check = { engine: Engine; passed: boolean }
export const auditText = [
  'The portal shall deliver a weekly digest.',
  'Include a booking form only if it fits the budget.',
  'No online payments.',
].join(' ')

export function auditEngineChecks(project: Session): Check[] {
  const old = head(project)
  const modelItem = old.items.find(
    (r) =>
      r.key.startsWith('ai:') &&
      /weekly digest/i.test(r.e.quote) &&
      r.status === 'review' &&
      r.kind === 'feature' &&
      r.mode === 'required',
  )
  const checks: Check[] = []
  const check = (engine: Engine, passed: boolean) => checks.push({ engine, passed })
  const isExact = Boolean(modelItem && exact(modelItem.e, old.docs))
  const graph = derive(old)
  const reverseLink = Boolean(
    modelItem &&
      graph.coverage.some(
        (row) =>
          row.clause.id === modelItem.e.clause &&
          row.requirements.includes(modelItem.id) &&
          row.result.includes('unresolved'),
      ),
  )
  check(
    'EvidenceLock',
    isExact && reverseLink && !old.items.some((r) => r.key.startsWith('ai:') && r.status === 'confirmed'),
  )
  check(
    'ScopeGraph',
    Boolean(
      modelItem &&
        graph.edges.some((e) => e.from === modelItem.id && e.to === 'D' + modelItem.id) &&
        validateGraph(
          graph.nodes.map((n) => n.id),
          graph.edges,
        ).length === 0,
    ),
  )
  check(
    'SmartClarify',
    Boolean(
      modelItem &&
        graph.questions.some(
          (q) => q.id === 'Q' + modelItem.id && q.targets.includes('D' + modelItem.id),
        ) &&
        graph.questions.some((q) => q.id === 'Qbudget' && q.targets.some((id) => id !== 'release')),
    ),
  )
  if (!modelItem || !isExact) {
    for (const name of engineNames.slice(3)) check(name, false)
    return checks
  }
  // Represent an explicit reviewer decision on a known synthetic fixture.
  // In the application a human compares the model interpretation to the source.
  const reviewed = reviewEvidence(project, modelItem.id)
  const reviewedHead = head(reviewed)
  const p = propose(reviewed, 'Include online payments.')
  const trial = preview(reviewed, p)
  const pending = { ...reviewed, proposals: [...reviewed.proposals, p] }
  const next = decide(pending, pending.proposals.length - 1, 'approved')
  check(
    'ClarifyLoop',
    head(pending).id === reviewedHead.id &&
      head(next).id === trial.v.id &&
      head(next).items.some((r) => r.id === modelItem.id && r.e.semantic === 'human'),
  )
  const changed = structuredClone(trial.v)
  changed.items.find((r) => r.id === modelItem.id)!.label = 'Unrelated alteration'
  check(
    'ScopeGuard',
    trial.findings.some((f) => f.message.includes('Exclusion removed')) &&
      guard(
        reviewedHead,
        changed,
        p.items.map((item) => item.after.id),
        next.versions.map((v) => v.id),
      ).some((f) => f.severity === 'block' && /unrelated/i.test(f.message)),
  )
  check(
    'AcceptanceForge',
    derive(head(next)).criteria.some((c) => c.requirement === modelItem.id && c.origin === 'proposed'),
  )
  const handover = brief(next)
  check(
    'Verified Handover Pack',
    handover.version === head(next).id &&
      handover.sections.Required.includes(modelItem.id) &&
      handover.sections.Traceability.includes(modelItem.e.quote) &&
      handover.sections['Coding prompt'].includes('What budget limit applies?') &&
      handover.sections.Conditions.includes('booking') &&
      handover.sections.Changes.includes('approved'),
  )
  return checks
}
