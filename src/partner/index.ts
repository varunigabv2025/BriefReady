import { z } from 'zod'
import type { Partners } from '../core/adapters'
import rawSamples from './sampleRequests.json'
import rawTemplates from './questionTemplates.json'
import { DeliverablesChecklist } from './DeliverablesChecklist'
import { AcceptanceCriteriaPanel } from './AcceptanceCriteriaPanel'
import { EvaluationLab } from './EvaluationLab'
import { messageFormatter } from './messageFormatter'
import { markdownExport } from './markdownExport'
import { textExport } from './textExport'

const text = z.string().trim().min(1)
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
export const SampleLibrary = z.array(z.strictObject({
  name: text.max(239),
  text: text.max(50000),
})).min(1).refine(
  rows => new Set(rows.map(row => normalize(row.name))).size === rows.length,
  'Sample names must be unique',
)
export const TemplateLibrary = z.array(z.strictObject({
  industry: text,
  key: text,
  question: text,
})).min(1).refine(
  rows => new Set(rows.map(row => JSON.stringify([normalize(row.industry), normalize(row.key)]))).size === rows.length,
  'Industry and decision key pairs must be unique',
)

export const partner: Readonly<Partners> = Object.freeze({
  samples: Object.freeze(SampleLibrary.parse(rawSamples).map(row => Object.freeze(row))),
  templates: Object.freeze(TemplateLibrary.parse(rawTemplates).map(row => Object.freeze(row))),
  DeliverablesChecklist,
  AcceptanceCriteriaPanel,
  EvaluationLab,
  messageFormatter,
  markdownExport,
  textExport,
})
