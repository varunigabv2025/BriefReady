import type { briefDocument } from '../core/briefDocument'
import type { Partners } from '../core/adapters'

type ExportBrief = Parameters<Partners['markdownExport']>[0]
/** Append saved approval and test-result information from the same ivory brief model.
 * Do not mutate the authoritative VerifiedBrief or infer passing tests from approval.
 */
export function savedExportBrief(data: ExportBrief, paper: ReturnType<typeof briefDocument>): ExportBrief {
  return {
    ...data,
    sections: {
      ...data.sections,
      'Saved brief status': paper.status,
      'Recorded completion results': paper.checklist.map(check =>
        [check.id, check.requirementName, check.approval, check.result, check.test].join(' · ')
      ).join('\n') || 'No completion results recorded.',
    },
  }
}
