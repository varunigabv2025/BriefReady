import { AcceptanceCriterion, type R, type V } from './contracts'
import type { z } from 'zod'
import { checklistRecords } from './handover'

type Criterion = z.infer<typeof AcceptanceCriterion>

export function criteriaFor(v: V): Criterion[] {
  const approved = new Set(v.accepted)
  const records = checklistRecords(v.notes)
  return v.items.flatMap((r) => {
    if (r.status !== 'confirmed' || ['optional', 'context'].includes(r.mode)) return []
    const id = 'AC-' + r.id
    const client = /^(acceptance criteria|definition of done|acceptance test)\s*:/i.test(r.e.quote)
    if (!client && r.kind !== 'feature' && r.kind !== 'constraint') return []
    const criterion = (suffix: string, test: string, earlierWording = test): Criterion => ({
      id: id + suffix,
      requirement: r.id,
      origin: approved.has(id + suffix) ? 'approved' : client ? 'client' : 'proposed',
      test:
        approved.has(id + suffix) && (!records[id + suffix] || records[id + suffix] === 'earlier-passed')
          ? earlierWording
          : test,
    })
    if (client) return [criterion('', 'Client-supplied check • ' + r.e.quote)]
    const earlierPrimary =
      r.mode === 'excluded'
        ? 'Inspect the agreed flows and confirm this exclusion is respected.'
        : r.mode === 'conditional'
          ? 'Show the feature only when the agreed condition is met. When the condition is false or unknown, confirm it remains unavailable.'
          : r.key === 'budget'
            ? 'Compare the priced scope with the stated budget using the same currency.'
            : r.key === 'date'
              ? 'Compare the planned handover with the agreed date.'
              : 'Exercise the agreed flow with representative valid input. Check the visible result against the requirement.'
    return [
      criterion('', scopeCheck(r), earlierPrimary + ' • ' + r.label),
      ...additional(r).map(([suffix, priorTest]) =>
        criterion('-' + suffix, supportingCheck(r, suffix), priorTest),
      ),
    ]
  })
}

function additional(r: R): [string, string][] {
  if (r.mode === 'excluded') return []
  if (r.mode === 'conditional')
    return [
      [
        'boundary',
        'Exercise the point where the stated condition changes. Use the client-agreed threshold and keep this test unresolved until that threshold is known.',
      ],
    ]
  if (r.key === 'menu') return [['empty', 'Show an empty menu and verify the client-agreed empty state.']]
  if (r.key === 'budget')
    return [
      [
        'boundary',
        'Compare the estimate at the stated cap and just above it in the same currency. Flag any amount above the cap for approval.',
      ],
    ]
  if (/booking|reservation|form|upload|search|checkout|payment/i.test(r.label))
    return [
      [
        'boundary',
        'Exercise valid values at the documented input limits. If limits are unspecified, request them before setting expectations.',
      ],
      [
        'error',
        'Try missing or invalid input and check that the flow does not report success or treat the request as completed. Verify the agreed error response separately.',
      ],
    ]
  return []
}

const withoutEnd = (text: string) => text.trim().replace(/[.!?]+$/, '')
const quote = (text: string) => '“' + withoutEnd(text) + '”'

function scopeCheck(r: R) {
  const label = withoutEnd(r.label)
  if (r.mode === 'excluded') {
    if (r.key === 'payment')
      return 'Verify that the delivered scope contains no online payment functionality.'
    return 'Review the delivered scope and verify this exclusion is respected: ' + quote(label) + '.'
  }
  if (r.mode === 'conditional') {
    return (
      'Check the scope and client decision for ' +
      quote(label) +
      '. Include the feature only after the stated condition is met and agreed.'
    )
  }
  if (r.key === 'budget') {
    const amounts = r.e.quote.match(/(?:₹|\$|€|£|(?:INR|USD|EUR|GBP)\s)\s*\d[\d,]*(?:\.\d+)?/gi)
    if (
      amounts?.length === 1 &&
      !/\b(?:estimate|around|approximately|about|range|starting at|from|at least|minimum|more than|less than|under|exactly)\b/i.test(
        r.e.quote,
      )
    )
      return 'Verify that the total approved project cost does not exceed ' + amounts[0] + '.'
    return 'Verify the approved cost against the stated budget: ' + quote(r.e.quote) + '.'
  }
  if (r.key === 'date' || r.key.startsWith('schedule:'))
    return 'Verify the delivery or event schedule against this recorded timing: ' + quote(label) + '.'
  if (r.key.startsWith('page:'))
    return (
      'Open the ' +
      label +
      ' and verify that it displays the agreed ' +
      label.replace(/ page$/i, '') +
      ' content.'
    )
  if (r.key === 'menu') return 'Verify that customers can view the agreed digital menu content.'
  if (/\bregister for events?\b/i.test(label))
    return 'Register for an agreed event and verify that the registration is recorded.'
  if (/\breceive confirmation emails?\b/i.test(label))
    return 'Complete the agreed action and verify that the intended recipient receives the confirmation email.'
  if (
    /^(?:build|create|add|include) (?:a )?(?:contact|intake|application|registration|booking) form$/i.test(
      label,
    )
  )
    return (
      'Open the ' +
      label.replace(/^(?:build|create|add|include) (?:a )?/i, '') +
      ' and verify that the agreed fields can be entered and submitted.'
    )
  if (r.key === 'payment' && /razorpay/i.test(label))
    return 'Use the agreed Razorpay payment flow and verify that the payment result matches the recorded outcome.'
  if (r.key === 'booking')
    return (
      'Make a booking using the agreed flow and verify that it is recorded as specified in ' +
      quote(label) +
      '.'
    )
  if (/^(?:build|create|add|include) (?:a )?search$/i.test(label))
    return 'Search for an agreed item and verify that the matching item is shown.'
  if (
    /\b(?:website|portal|dashboard|application|app)\b/i.test(label) &&
    /^(?:we (?:need|want)|build|create)\b/i.test(label)
  )
    return (
      'Open the delivered site or application and verify that it serves this agreed purpose: ' +
      quote(label) +
      '.'
    )
  return (
    'Compare the delivered result with this requirement and verify that each stated outcome is present: ' +
    quote(label) +
    '.'
  )
}

function supportingCheck(r: R, suffix: string) {
  if (r.mode === 'conditional')
    return (
      'Check ' +
      quote(r.label) +
      ' with the stated condition unmet or undecided. The feature stays outside committed scope.'
    )
  if (r.key === 'budget')
    return (
      'After confirming the budget, check a price at the limit and one above it. The higher price requires a new budget decision. Source: ' +
      quote(r.e.quote) +
      '.'
    )
  if (suffix === 'empty')
    return 'If the client specifies an empty-menu state, verify that it appears when the agreed menu contains no entries.'
  if (suffix === 'error')
    return (
      'For ' +
      quote(r.label) +
      ', try missing or invalid input where the client has defined input requirements. Verify that the action is not recorded as successful.'
    )
  return (
    'For ' +
    quote(r.label) +
    ', test inputs at the limits the client has agreed. Record any unspecified limits as decisions still needed.'
  )
}
