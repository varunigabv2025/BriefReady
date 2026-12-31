import { z } from 'zod'
import { EvaluationResult } from './contracts'
const tags = z.array(z.string())
export const Benchmark = z.object({
  id: z.string(),
  split: z.enum(['development', 'held-out']),
  request: z.string(),
  reply: z.string().optional(),
  requirements: tags,
  decisions: tags,
  expectedChanges: tags,
  regressions: tags,
})
export const Observation = z.object({
  requirements: tags,
  decisions: tags,
  changes: tags,
  regressions: tags,
  quoteValid: z.array(z.boolean()),
  confirmedSupported: z.array(z.boolean()),
  semanticErrors: z.array(z.boolean()),
  covered: z.array(z.boolean()),
  relevant: z.array(z.boolean()),
})
const ratio = (n: number, d: number) => (d ? n / d : null)
function avg(a: boolean[]) {
  return ratio(a.filter(Boolean).length, a.length)
}
function scores(label: string, g: string[], p: string[]) {
  const gold = new Set(g),
    pred = new Set(p),
    n = [...gold].filter((x) => pred.has(x)).length
  return {
    [label + 'Precision']: ratio(n, pred.size),
    [label + 'Recall']: ratio(n, gold.size),
    [label + 'F1']: ratio(2 * n, pred.size + gold.size),
  }
}
export function evaluate(raw: unknown, result: unknown) {
  const b = Benchmark.parse(raw),
    o = Observation.parse(result)
  const unexpected = o.changes.filter((x) => !b.expectedChanges.includes(x)).length
  return EvaluationResult.parse({
    ...scores('requirements', b.requirements, o.requirements),
    ...scores('decisions', b.decisions, o.decisions),
    ...scores('regression', b.regressions, o.regressions),
    quoteValidity: avg(o.quoteValid),
    unsupported: avg(o.confirmedSupported.map((x) => !x)),
    semanticError: avg(o.semanticErrors),
    coverage: avg(o.covered),
    relevance: avg(o.relevant),
    correctUpdates: avg(b.expectedChanges.map((x) => o.changes.includes(x))),
    unrelated: unexpected,
  })
}
