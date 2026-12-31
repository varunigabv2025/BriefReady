import type { briefDocument } from '../core/briefDocument'
import type { Partners } from '../core/adapters'

type ExportBrief = Parameters<Partners['markdownExport']>[0]
/** Use the same title, approval status and test results as the saved ivory brief.
 * Do not mutate the authoritative VerifiedBrief or infer passing tests from approval.
 */
export function savedExportBrief(data: ExportBrief, paper: ReturnType<typeof briefDocument>): ExportBrief {
  return {
    ...data,
    title: paper.title + ' · ' + paper.status,
    sections: {
      ...data.sections,
      'Saved brief status': paper.status,
      'Recorded completion results': paper.checklist.map(check =>
        [check.id, check.requirementName, check.approval, check.result, check.test].join(' · ')
      ).join('\n') || 'No completion results recorded.',
    },
  }
}
