import { describe, expect, test } from 'vitest'
import type { Partners } from '../../src/core/adapters'
import { Sample } from './fixtures'
import raw from '../../src/partner/sampleRequests.json'
const samples: Partners['samples'] = raw
const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const unique = (rows: typeof samples) => new Set(rows.map(r => normalize(r.name))).size === rows.length
describe('Sample request library', () => {
  test('five fictional industries use the strict shared shape', () => {
    expect(Sample.array().parse(samples)).toHaveLength(5)
    for (const domain of ['Restaurant', 'E-commerce', 'Education', 'Healthcare appointments', 'Portfolio'])
      expect(samples.filter(s => s.name.includes(domain))).toHaveLength(1)
  })
  test('stable names are unique even after normalization', () => {
    expect(unique(samples)).toBe(true)
    expect(unique([...samples, { ...samples[0], name: '  ' + samples[0].name.toUpperCase() + '  ' }])).toBe(false)
  })
  test('rejects extra fields, blank text and excessive length', () => {
    for (const row of [{ ...samples[0], id: 'extra' }, { name: 'x', text: ' ' }, { name: 'x', text: 'x'.repeat(50001) }])
      expect(Sample.safeParse(row).success).toBe(false)
  })
})
