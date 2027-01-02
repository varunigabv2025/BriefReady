import type { R } from './contracts'
import { redactPrivate } from './privacy'
import { clean } from './language'

export function askAbout(r: R, budget?: R) {
  const label = clean(redactPrivate(r.label))
  const simpleLabel = label.replace(/^(?:We (?:need|want|might need) |Include |Add )/i, '')
  const [subjectLabel, condition] = simpleLabel.split(/,?\s+(?:but\s+)?only if\s+/i, 2)
  // Restore the source spelling after the parser capitalizes a feature label.
  const quote = redactPrivate(r.e.quote)
  const offset = quote.toLowerCase().indexOf(subjectLabel.toLowerCase())
  const sourceName = offset < 0 ? '' : quote.slice(offset, offset + subjectLabel.length)
  const feature = sourceName.toLowerCase() === subjectLabel.toLowerCase() ? sourceName : subjectLabel
  if (r.status === 'conflicting') {
    const subject = r.key === 'date' ? 'the delivery date'
      : r.key === 'budget' ? 'the budget'
      : r.key === 'payment' ? 'payments'
      : r.key === 'booking' ? 'booking'
      : '“' + feature + '”'
    return { question: 'The instructions differ. What should we agree on for ' + subject + '?', options: [], blocks: true }
  }
  if (r.mode === 'conditional') {
    const amount = budget?.status === 'confirmed'
      ? redactPrivate(budget.e.quote).match(/(?:₹|\$|€|£|INR|USD|EUR|GBP)\s*\d(?:[\d,.]*\d)?|\b\d[\d,.]*\s+(?:INR|USD|EUR|GBP)\b/iu)?.[0]
      : undefined
    const budgetOnly = condition && /^(?:it fits (?:the |our )?budget|(?:the |our )?budget (?:permits|allows))$/i.test(condition)
    const approver = condition?.match(/^([\p{L}]+(?: [\p{L}]+){0,4}) approves$/iu)?.[1]
    let question = 'Has the condition in “' + label + '” been met?'
    if (budgetOnly)
      question = 'Can we include ' + feature + ' within the project budget' + (amount ? ' of ' + amount : '') + '?'
    else if (approver)
      question = 'Has ' + approver + ' approved ' + feature + '?'
    else if (condition?.toLowerCase() === 'approved')
      question = 'Has “' + feature + '” been approved?'
    else if (condition)
      question = 'Has the condition for “' + feature + '” been met (“' + condition + '”)?'
    return {
      question,
      options: r.key === 'payment' && /^online payments$/i.test(feature)
        ? ['Include online payments.', 'Exclude online payments.']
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
  if (r.key === 'content') {
    // Never offer a restaurant-specific reply for unrelated source material.
    const photos = /\b(?:photos?|photographs?)\b/i.test(label)
    const copy = /\b(?:content|copywriting)\b/i.test(label)
    const subject = photos && (copy || /\bmenu\b/i.test(label) && /\bmaintain\b/i.test(label)) ? 'photographs and content'
      : photos ? 'photographs' : /\bcopywriting\b/i.test(label) ? 'copywriting' : 'content'
    const item = /\bmenu photographs and content\b/i.test(label) ? 'menu photographs and content' : subject
    return {
      question: 'Who supplies the ' + subject + '?',
      options: ['We will provide the ' + item + '.', 'The developer will provide the ' + item + '.'],
      blocks: true,
    }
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
