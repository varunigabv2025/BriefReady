import type { R } from './contracts'

export type SourceSpan = Pick<R['e'], 'doc' | 'start' | 'end' | 'quote'> & { id: string }
type Reading = Pick<R, 'label' | 'key' | 'mode' | 'kind' | 'status'>
const month = '(?:January|February|March|April|May|June|July|August|September|October|November|December)'
const calendarDate = new RegExp(
  '\\b(?:' + month + ' \\d{1,2}|\\d{1,2} ' + month + '|\\d{4}-\\d{2}-\\d{2})\\b',
  'i',
)
const lifecycle =
  /^(?:the )?(.+? dates?|schedule|venue) (?:is|are|has|have) (?:not (?:yet )?(?:been )?(?:finalized|confirmed|set|agreed)|still undecided|to be confirmed)/i
const unresolvedOwner =
  /^(?:we|the client|they) (?:haven['’]t decided|have not decided|are unsure) who (?:will|should) (?:provide|prepare|supply|write|create) (.+)$/i
const positive = /^((?:the )?[\p{L}]+(?: [\p{L}]+){0,5}?) (?:must|should|shall) (?:be able to )?(\S.*)$/iu
const clearVerb =
  /^(?:register|receive|send|download|upload|search|view|track|submit|show|display|export|allow|encrypt|log|retain|archive|record|store|support|notify|list|book|save|print|process|open|access|publish|include|provide|generate|validate|filter|approve|reject)\b/i
const risky =
  /\b(?:except|unless|but|however|not only|might not|may not|without approval|not sure|if|only|either|or|never|cannot|not|no|without|alternatively|maybe|possibly|tbd)\b|\?/i
export const clean = (s: string) => s.trim().replace(/[.!?;]+$/, '')
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const slug = (s: string) => clean(s).toLowerCase().replace(/\s+/g, ' ')
function splitAt(span: SourceSpan, start: number, end: number) {
  const offset = span.start + start
  return {
    id: span.doc + '@' + offset,
    doc: span.doc,
    start: offset,
    end: span.start + end,
    quote: span.quote.slice(start, end),
  }
}

export function splitIndependent(span: SourceSpan) {
  // Split only when the right side is an independently stated action or decision.
  // A contrast such as “but only if” constrains the preceding item.
  const separator =
    /,?\s+\b(?:but|however|and)\b\s+(?=(?:(?:the|our) [\p{L}]+(?: [\p{L}]+){0,4} )?(?:must|should|shall)\s|(?:do not include|include|add|exclude|remove|we (?:need|want|do not|haven['’]t)|(?:the )?[\p{L} ]{2,60}?(?:is|are|has|have) not (?:yet )?(?:been )?(?:finalized|confirmed|set|agreed))\b)/giu
  const result: SourceSpan[] = []
  let start = 0
  for (const m of span.quote.matchAll(separator)) {
    if (m.index === start) continue
    result.push(splitAt(span, start, m.index))
    start = m.index + m[0].length
  }
  result.push(splitAt(span, start, span.quote.length))
  return result
}

const owner =
  /^(we|client|the client|developer|the developer|you) (?:will|must|shall) (?:provide|prepare|supply|write|create) (.+)$/i
const ownerKeys = (s: string) =>
  clean(s)
    .split(/\s*,\s*|\s+and\s+/i)
    .map((t) => t.replace(/^and\s+/i, '').trim())
    .filter(Boolean)
export function readings(text: string): Reading[] {
  const sentence = clean(text)
  const row = (
    key: string,
    label: string,
    kind: R['kind'] = 'feature',
    mode: R['mode'] = 'required',
    status: R['status'] = 'confirmed',
  ): Reading => ({ key, label, kind, mode, status })
  // A currency after the amount is common in client messages. Match the
  // entire constraint so an estimate, range or condition cannot set a cap.
  if (!text.includes('?') &&
    /^(?:(?:our|the) )?(?:maximum |project )?budget(?: is|:| of)?\s+\d+(?:,\d{3})*(?:\.\d{1,2})?\s+(?:INR|USD|GBP|EUR)$/i.test(sentence))
    return [row('budget', text, 'constraint')]
  const dateDecision = sentence.match(lifecycle)
  if (dateDecision)
    return [
      row(
        'schedule:' + slug(dateDecision[1]).replace(/ dates?$/, ''),
        dateDecision[1],
        'constraint',
        'context',
        'missing',
      ),
    ]
  const scheduleReply = sentence.match(
    /^(?:the )?(.+? dates?|festival|conference|event|workshop|training|inspection|appointment) (?:is|are|will (?:be|take place)) (?:on )?(.+)$/i,
  )
  if (scheduleReply && calendarDate.test(scheduleReply[2]) && !risky.test(scheduleReply[2])) {
    const subject = slug(scheduleReply[1]).replace(/ dates?$/, '')
    return [row('schedule:' + subject, text, 'constraint')]
  }
  const undecided = sentence.match(unresolvedOwner)
  if (
    undecided &&
    !/^(?:menu )?photographs and content[.!]?$/i.test(undecided[1]) &&
    !/\bor\b|\?/i.test(undecided[1])
  ) {
    return ownerKeys(undecided[1]).map((item) =>
      row('owner:' + slug(item), item, 'context', 'context', 'missing'),
    )
  }
  const assigned = sentence.match(owner)
  if (assigned && !risky.test(assigned[2]) && !/(?:photo|copywriting|\bcontent\b)/i.test(assigned[2])) {
    return ownerKeys(assigned[2]).map((item) =>
      row(
        'owner:' + slug(item),
        capitalize(assigned[1]) + ' will provide ' + item,
        /^(we|client|the client)$/i.test(assigned[1]) ? 'client' : 'developer',
      ),
    )
  }
  if (
    calendarDate.test(sentence) &&
    /\b(?:ready|delivered|completed|shipped|launched|released) (?:on or before|before|by|no later than|on)\b/i.test(
      sentence,
    ) &&
    !/\b(?:if|unless|except|but|not|might|maybe|prefer|or)\b/i.test(
      sentence.replace(/on or before/gi, 'on'),
    ) &&
    !/\?/.test(text)
  ) {
    return [row('date', text, 'constraint')]
  }
  const conditional = sentence.match(
    /^(?:(?:we|the client) (?:might |may |will )?(?:need|want|include|add|require)|(?:include|add|enable|support)) (.+?)(?:,\s*(?:but\s*)?|\s+(?:but\s+)?)only if (.+)$/i,
  )
  if (
    conditional &&
    !text.includes('?') &&
    !/\b(?:not|no|except|unless|and|or|without|never|cannot|excluding)\b|[,;]/i.test(conditional[1]) &&
    !/\b(?:not|no|except|unless|and|or|without|never|cannot|however|but|instead)\b|[,;]/i.test(conditional[2])
  ) {
    const feature = conditional[1]
    const key = /\bpayments?\b|checkout|razorpay/i.test(feature)
      ? 'payment'
      : /\bbookings?\b|reservations?/i.test(feature)
        ? 'booking'
        : 'feature:' + slug(feature.replace(/^(?:a|an|the) /i, ''))
    return [row(key, capitalize(feature) + ' only if ' + conditional[2], 'feature', 'conditional')]
  }
  const off = sentence.match(
    /^(?:(?:we|the client) (?:do not|don['’]t) (?:need|require)|do not (?:include|add|enable|support)) (.+)$/i,
  )
  if (off && !risky.test(off[1]) && !/\b(?:and|need|want|include|add|require)\b|[,;]/i.test(off[1])) {
    const feature = off[1].replace(/^(?:a|an|the) /i, '')
    return [
      row(
        /\bpayments?\b/i.test(feature) ? 'payment' : 'feature:' + slug(feature),
        text,
        'feature',
        'excluded',
      ),
    ]
  }
  const action = sentence.match(positive)
  if (action && !risky.test(sentence)) {
    const parts = action[2].split(/\s+and\s+(?=[\p{L}])/iu)
    if (parts.length <= 3 && parts.every((p) => clearVerb.test(p) && !/\band\b|[,;]/i.test(p))) {
      return parts.map((p) =>
        row(
          'feature:' + slug(action[1] + ' ' + p),
          capitalize(action[1]) +
            ' ' +
            (/\b(?:must|shall)\b/i.test(text) ? 'must ' : 'should ') +
            (/\bbe able to\b/i.test(text) ? 'be able to ' : '') +
            p,
        ),
      )
    }
  }
  return []
}

export function suggestedTitle(items: R[]) {
  for (const item of items) {
    if (
      item.status !== 'confirmed' ||
      item.e.semantic !== 'literal rule' ||
      item.mode !== 'required' ||
      !['feature', 'objective'].includes(item.kind)
    )
      continue
    const source = clean(item.e.quote)
    const inverted = source.match(
      /^(?:we (?:need|want)|build|create) (?:a|an) (website|portal|app|application|dashboard|platform|tool) for (?:our |the |a |an )?(.+)$/i,
    )
    const direct = source.match(
      /^(?:we (?:need|want)|build|create) (?:a|an) (.+?\b(?:website|portal|app|application|dashboard|platform|tool|form))(?=$| with\b)/i,
    )
    const title = inverted ? inverted[2] + ' ' + inverted[1] : direct?.[1]
    if (title && title.length <= 100 && !risky.test(title) && !/[,;:]|\band\b/i.test(title)) {
      return title.replace(/\b[\p{L}]/gu, (c) => c.toUpperCase())
    }
  }
  return ''
}
