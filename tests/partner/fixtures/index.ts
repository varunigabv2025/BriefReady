import { z } from 'zod'
import { VerifiedBrief, EvaluationResult } from '../../../src/core/contracts'
import raw from './brief.json'

const text = z.string().trim().min(1)
export const Sample = z.strictObject({ name: text, text: text.max(50000) })
function frozen<T>(x: T): T {
  if (x && typeof x === 'object') {
    Object.values(x).forEach(frozen)
    Object.freeze(x)
  }
  return x
}
// Original fictional preview, not benchmark data.
export const brief = frozen(VerifiedBrief.parse(raw))
// Synthetic presentation fixture; not measured performance.
export const metrics = frozen(EvaluationResult.parse({
  requirementsF1: 0.625,
  unrelated: 2,
  unsupported: 0,
  coverage: null,
}))
