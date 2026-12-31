import { z } from 'zod'
import { Benchmark, Observation, evaluate } from '../core/evaluate'

const row = z.object({ gold: Benchmark, offline: Observation })
const rowsSchema = z.array(row).min(1).max(1000)
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
/** Score only explicitly supplied local development observations, not gold-only drafts. */
export function scoreDevelopmentObservations(input: unknown) {
  const rows = rowsSchema.parse(input)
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
