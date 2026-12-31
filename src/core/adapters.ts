import type { z } from 'zod'
import type * as C from './contracts'
type Brief = z.infer<typeof C.VerifiedBrief>
export type Partners = {
  samples: readonly { name: string; text: string }[]
  templates: readonly { industry: string; key: string; question: string }[]
  DeliverablesChecklist: (p: {
    items: readonly z.infer<typeof C.Deliverable>[]
    onCheck: (id: string) => void
  }) => React.ReactNode
  AcceptanceCriteriaPanel: (p: {
    items: readonly z.infer<typeof C.AcceptanceCriterion>[]
    onApprove: (id: string) => void
  }) => React.ReactNode
  messageFormatter: (
    q: readonly z.infer<typeof C.ClarificationQuestion>[],
    channel: 'email' | 'whatsapp',
  ) => string
  markdownExport: (b: Readonly<Brief>) => string
  textExport: (b: Readonly<Brief>) => string
  EvaluationLab: (p: { results: z.infer<typeof C.EvaluationResult> | null }) => React.ReactNode
}
