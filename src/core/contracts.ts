import { z } from 'zod'
const str = z.string().min(1),
  strings = z.array(str),
  id = str
export const SourceDocument = z.object({
  id,
  name: str.max(256),
  text: str.max(50000).refine((s) => !!s.trim()),
  origin: z.enum(['text', 'parsed', 'transcript']),
})
export const input = z
  .array(SourceDocument)
  .min(1)
  .max(50)
  .refine(
    (ds) =>
      new Set(ds.map((d) => d.id)).size === ds.length && ds.reduce((n, d) => n + d.text.length, 0) <= 50000,
  )
const span = z.object({ doc: id, start: z.int().nonnegative(), end: z.int().positive(), quote: str })
export const SourceClause = span.extend({ id })
export const EvidenceReference = span.extend({
  clause: id,
  version: id,
  exact: z.boolean(),
  semantic: z.enum(['literal rule', 'human', 'review', 'transcript']),
})
export const RequirementStatus = z.enum([
  'confirmed',
  'unclear',
  'missing',
  'conflicting',
  'unsupported',
  'review',
])
export const RequirementModality = z.enum(['required', 'excluded', 'conditional', 'optional', 'context'])
export const Requirement = z.object({
  id,
  key: str,
  label: str,
  status: RequirementStatus,
  mode: RequirementModality,
  e: EvidenceReference,
  kind: z.enum(['feature', 'constraint', 'client', 'developer', 'objective', 'context']),
})
export const Deliverable = z.object({ id, label: str, blockers: strings })
export const Dependency = z.object({
  from: id,
  to: id,
  type: z.enum(['blocks', 'supports', 'depends on', 'conflicts with', 'requires clarification']),
  inferred: z.boolean(),
})
export const MissingDecision = z.object({ id, question: str, targets: strings })
export const ClarificationQuestion = MissingDecision.extend({
  rank: z.number(),
  why: str,
  options: strings,
})
export const ClientReply = z.object({ text: str.max(12000), target: str.optional() })
export const AcceptanceCriterion = z.object({
  id,
  requirement: id,
  test: str,
  origin: z.enum(['proposed', 'client', 'approved', 'AI proposal']),
})
export const ChangeProposal = z.object({
  after: Requirement,
  action: z.enum(['add', 'modify', 'remove', 'correct', 'conflict', 'review']),
})
export const ChangeSet = z.object({
  base: id,
  docs: z.array(SourceDocument),
  items: z.array(ChangeProposal).min(1),
  state: z.enum(['pending', 'deferred', 'rejected', 'approved']),
})
export const ProjectVersion = z.object({
  id,
  docs: input,
  items: z.array(Requirement).min(1).max(300),
  reason: str,
  notes: z.string().max(6000),
  accepted: strings,
})
export const ProjectSession = z.object({
  schema: z.literal(1),
  id,
  name: str.max(120),
  rev: z.int().nonnegative(),
  mode: str,
  versions: z.array(ProjectVersion).min(1),
  proposals: z.array(ChangeSet),
})
export const RegressionResult = z.object({ severity: z.enum(['block', 'warning']), message: str })
export const CoverageReport = z.array(
  z.object({ clause: SourceClause, requirements: strings, result: str }),
)
export const ReadinessReport = z.object({
  ready: z.number(),
  total: z.number(),
  deliverables: z.array(Deliverable),
})
export const VerifiedBrief = z.object({
  title: str,
  version: id,
  sections: z.record(str, z.string()),
  requirements: z.array(Requirement),
  criteria: z.array(AcceptanceCriterion),
  coverage: CoverageReport,
  readiness: ReadinessReport,
})
export const EvaluationResult = z.record(str, z.number().nullable())
export type Doc = z.infer<typeof SourceDocument>
export type R = z.infer<typeof Requirement>
export type V = z.infer<typeof ProjectVersion>
export type Session = z.infer<typeof ProjectSession>
export type Change = z.infer<typeof ChangeSet>
export type Edge = z.infer<typeof Dependency>
export type Finding = z.infer<typeof RegressionResult>
export const Suggestions = z.object({
  claims: z
    .array(
      z.object({
        clause: str,
        quote: str,
        label: str.max(300),
        mode: RequirementModality,
        kind: Requirement.shape.kind,
      }),
    )
    .max(200),
})
