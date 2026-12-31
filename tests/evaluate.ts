import { readFileSync } from 'node:fs'
import { Benchmark, evaluate, Observation } from '../src/core/evaluate'
import { z } from 'zod'
const row = z.object({
  gold: Benchmark,
  raw: Observation,
  exact: Observation,
  full: Observation,
  offline: Observation,
})
if (process.argv[2] === 'schema') console.log(JSON.stringify(z.toJSONSchema(row), null, 2))
else
  for (const r of row.array().parse(JSON.parse(readFileSync(process.argv[2], 'utf8')))) {
    for (const stage of ['raw', 'exact', 'full', 'offline'] as const)
      console.log(
        JSON.stringify({ id: r.gold.id, split: r.gold.split, stage, metrics: evaluate(r.gold, r[stage]) }),
      )
  }
