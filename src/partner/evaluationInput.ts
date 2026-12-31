import { z } from 'zod'
import { Benchmark, Observation, evaluate } from '../core/evaluate'

const label = z.string().refine(value =>
  value === value.trim() && /[\p{L}\p{N}]/u.test(value) && !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u200b]/u.test(value),
)
const labels = z.array(label).refine(values => new Set(values).size === values.length)
const sharedLabels = { requirements: labels, decisions: labels, regressions: labels }
const row = z.object({
  gold: Benchmark.extend({ ...sharedLabels, expectedChanges: labels }),
  offline: Observation.extend({ ...sharedLabels, changes: labels }),
})
const rowsSchema = z.array(row).min(1).max(1000)
const labelFields = new Set([...Object.keys(sharedLabels), 'expectedChanges', 'changes'])
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
/** Score only explicitly supplied local development observations, not gold-only drafts. */
export function scoreDevelopmentObservations(input: unknown) {
  const parsed = rowsSchema.safeParse(input)
  if (!parsed.success) {
    const invalidLabels = parsed.error.issues.find(issue => labelFields.has(String(issue.path[2])))
    if (invalidLabels) {
      const [index, source, field] = invalidLabels.path
      throw Error(`Invalid labels in case ${Number(index) + 1} (${String(source)}.${String(field)}). Use unique, single-line labels with letters or numbers and no surrounding whitespace.`)
    }
    throw parsed.error
  }
  const rows = parsed.data
  if (rows.some(r => r.gold.split !== 'development')) {
    throw Error('Only development observations can be opened here. Keep held-out cases separate.')
  }
  for (const values of [rows.map(r => r.gold.id), rows.map(r => r.gold.request)]) {
    const names = values.map(normalize)
    if (names.some(x => !x) || new Set(names).size !== names.length)
      throw Error('Cases must have unique, nonempty IDs and requests.')
  }
  // Never retain, display, or transmit the gold labels or observations.
  return rows.map(r => evaluate(r.gold, r.offline))
}
