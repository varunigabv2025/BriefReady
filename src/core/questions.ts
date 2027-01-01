import type { R } from './contracts'
import { redactPrivate } from './privacy'
import { clean } from './language'

export function askAbout(r: R, budget?: R) {
  const label = clean(redactPrivate(r.label))
  const simpleLabel = label.replace(/^(?:We (?:need|want|might need) |Include |Add )/i, '')
  const feature = simpleLabel.split(/,?\s+(?:but\s+)?only if\b/i)[0]
  const amount =
    budget?.status === 'confirmed'
      ? budget.e.quote.match(/(?:₹|\$|€|£|INR|USD|EUR)\s*\d[\d,.]*\d|\b(?:INR|USD|EUR) \d\b/iu)?.[0]
      : undefined
  if (r.status === 'conflicting')
    return { question: 'Which instruction should apply to ' + feature + '?', options: [], blocks: true }
  if (r.mode === 'conditional') {
    const money = /\bbudget\b/i.test(label)
    return {
      question: money
        ? 'Should ' +
          feature.toLowerCase() +
          ' fit ' +
          (amount ? 'within ' + amount : 'the current budget') +
          ', be excluded from the first release, or be considered with more funding?'
        : 'Can the condition for ' + feature.toLowerCase() + ' be met before release?',
      options:
        r.key === 'payment'
          ? ['Include online payments.', 'Exclude online payments from the first release.']
          : [],
      blocks: true,
    }
  }
  if (r.key.startsWith('owner:'))
    return { question: 'Who will provide ' + label + '?', options: [], blocks: true }
  if (r.key.startsWith('schedule:'))
    return {
      question:
        'When will ' +
        ('the ' +
          label
            .toLowerCase()
            .replace(/^the /, '')
            .replace(/ dates?$/, '')) +
        ' take place?',
      options: [],
      blocks: true,
    }
  if (r.key === 'date') return { question: 'Which launch date is agreed?', options: [], blocks: true }
  if (r.key === 'budget')
    return { question: 'Which amount is the approved budget limit?', options: [], blocks: true }
  if (r.key === 'content')
    return {
      question: 'Who supplies the photographs and content?',
      options: ['We will provide the menu photographs and content.', 'Developer will provide the content.'],
      blocks: true,
    }
  if (r.key.startsWith('ai:'))
    return { question: 'Does the client confirm this interpretation? ' + label, options: [], blocks: false }
  if (r.kind === 'context')
    return {
      question: 'Does this statement change the agreed scope? “' + label + '”',
      options: [],
      blocks: false,
    }
  return {
    question: 'What should the developer treat as agreed for ' + feature + '?',
    options: [],
    blocks: r.mode === 'required',
  }
}
