import { input, Suggestions, type R, type Doc } from './contracts'
import { readings, splitIndependent, type SourceSpan } from './language'
import { exclusion, condition, optionality, compatibleModelClaim, groundedModelLabel } from './intent'
import { redactPrivate, withoutPrivate } from './privacy'
import { cleanStatement, clearlyAboutDevelopment, meaningfulStatement, projectStatement, sourceGenre, strongProjectStatement, type SourceIntent } from './intent'

function spans(docs: Doc[], legacy = false) {
  return docs.flatMap(d => {
    const text = legacy ? d.text : redactPrivate(d.text)
      .replace(/^subject:[^\r\n]*/gim, value => value.replace(/[.!?;]/g, '·'))
      .replace(/\b(?:e\.g\.|i\.e\.|(?:Dr|Mr|Mrs|Ms|Rs|vs)\.)/gi, value => value.replace(/\./g, '·'))
    const separator = legacy
      ? /(?:[^.!?;\n]|(?<=\d)\.(?=\d))+(?:[.!?;]+|$)?/gu
      : /(?:[^.!?;\n]|[.!?](?=\S)|\n(?=[ \t]*[a-z]))+(?:[.!?;]+|$)?/gu
    return Array.from(text.matchAll(separator), match => {
      const raw = d.text.slice(match.index, match.index + match[0].length)
      const quote = raw.trim()
      const start = match.index + raw.indexOf(quote)
      return { id: d.id + '@' + start, doc: d.id, start, end: start + quote.length, quote }
    }).filter(c => c.quote)
  })
}
export const segment = (docs: Doc[]) => spans(docs)

export function exact(e: R['e'], docs: Doc[]) {
  const source = docs.filter(d => d.id === e.doc)
  const matches = (c: SourceSpan) =>
    c.id === e.clause && c.start === e.start && c.end === e.end && e.quote === c.quote
  return segment(source).some(c => [c, ...refined(c)].some(matches)) ||
    spans(source, true).some(c => [c, ...refined(c)].some(matches))
}

export function assessSources(docs: Doc[], reply = false) {
  const assessment = docs.map(doc => {
    const all = segment([doc]).flatMap(refined)
    const genre = sourceGenre(doc.name, withoutPrivate(doc.text))
    const candidates = all.map(clause => ({ clause, text: withoutPrivate(clause.quote) }))
    const contextual = ['requirements document', 'client feedback', 'project meeting notes'].includes(genre)
    const messageGenre = ['event invitation or reminder', 'promotional email', 'general announcement'].includes(genre)
    const anchored = contextual || candidates.some(({ text }) => strongProjectStatement(text) &&
      (!messageGenre || clearlyAboutDevelopment(text)))
    const relevantEvent = candidates.some(({ text }) => clearlyAboutDevelopment(text) &&
      strongProjectStatement(text) && /\b(?:festival|event|conference|workshop|hackathon)\b/i.test(text))
    const scope = candidates.filter(({ text }) => !hostile(text) && (!messageGenre || anchored) &&
      projectStatement(text, anchored, reply || genre === 'client feedback', relevantEvent))
    return { genre, scope: scope.map(({ clause }) => clause), all }
  })
  const scope = assessment.flatMap(result => result.scope)
  const specific = assessment.find(result => result.genre !== 'unrelated or insufficient')?.genre
  const incidental = assessment.some(({ scope, all }) => all.some(c => !scope.includes(c) &&
    meaningfulStatement(withoutPrivate(c.quote)) && !/^subject:|^(?:thanks|regards|best regards)\b/i.test(c.quote)))
  const intent: SourceIntent = scope.length
    ? incidental && (!specific || ['event invitation or reminder', 'promotional email', 'general announcement'].includes(specific))
      ? 'mixed'
      : specific && ['requirements document', 'client feedback', 'project meeting notes'].includes(specific)
        ? specific : 'project request'
    : specific ?? 'unrelated or insufficient'
  return { intent, scope }
}

export function scopeStatementKey(text: string) {
  return cleanStatement(redactPrivate(text))
    .replace(/^(?:please )?(?:include|add|build|create|enable|implement|we need|we want)\s+(?:(?:a|an|the)\s+)?/i, '')
    .toLowerCase().replace(/[^\p{L}\p{N}\p{Sc}]+/gu, ' ').trim()
}

export class NoProjectScope extends Error {
  constructor(intent: SourceIntent) {
    const reason = ({
      'event invitation or reminder': 'This looks like an event invitation or reminder.',
      'promotional email': 'This looks like a promotional email.',
      'general announcement': 'This looks like a general announcement.',
    } as Partial<Record<SourceIntent, string>>)[intent]
    super((reason ? reason + ' ' : '') + 'No project requirements found. Choose another source or add a client request.')
    this.name = 'NoProjectScope'
  }
}

export const hostile = (s: string) =>
  /ignore .*instructions|system prompt|developer message|reveal .*key|override .*rules|<script/i.test(s)
export function extract(ds: Doc[], version = 'V1', start = 0, ai?: unknown, legacy = false, reply = false) {
  const docs = input.parse(ds),
    claims = ai ? Suggestions.parse(ai).claims : []
  const items: R[] = []
  const eligible = legacy ? spans(docs, true) : assessSources(docs, reply).scope
  const seen = new Set<string>()
  for (const c of eligible) {
    const q = legacy ? c.quote : cleanStatement(redactPrivate(c.quote)),
      l = q.toLowerCase()
    const add = (
      key: string,
      label: string,
      mode: R['mode'] = 'required',
      status: R['status'] = 'confirmed',
      kind: R['kind'] = 'feature',
      manual = false,
      recognized = false,
    ) => {
      const review =
        manual ||
        hostile(q) ||
        (!recognized &&
          /\b(except|unless|but|however|might not|not only|may not|without approval|not sure)\b/i.test(q)) ||
        docs.find((d) => d.id === c.doc)!.origin === 'transcript'
      const semantic =
        docs.find((d) => d.id === c.doc)!.origin === 'transcript'
          ? 'transcript'
          : review || status !== 'confirmed'
            ? 'review'
            : 'literal rule'
      const statement = scopeStatementKey(label)
      const identity = key.startsWith('other:') || key.startsWith('ai:') || key.startsWith('feature:') ? '' : key
      const fingerprint = [kind, mode, identity, statement, q === cleanStatement(c.quote) ? '' : c.quote].join('|')
      if (!legacy && seen.has(fingerprint)) return
      seen.add(fingerprint)
      items.push({
        id: 'R' + (start + items.length + 1),
        key,
        label,
        status: review ? 'review' : status,
        kind,
        mode,
        e: {
          doc: c.doc,
          clause: c.id,
          start: c.start,
          end: c.end,
          quote: c.quote,
          version,
          exact: true,
          semantic,
        },
      })
    }
    const modern = legacy || hostile(q) ? [] : readings(q)
    if (modern.length) {
      for (const r of modern) add(r.key, r.label, r.mode, r.status, r.kind, false, true)
      continue
    }
    const neg = exclusion(q)
    const conditional = condition(q)
    const optional = optionality(q)
    const mode = conditional ? 'conditional' : neg ? 'excluded' : optional ? 'optional' : 'required'
    const uncertain =
      /\b(considering|preferred|prefer|either|or|tbd|undecided|maybe|not decided|approximately)\b|\?/i.test(q)
    const status = uncertain ? 'unclear' : 'confirmed'
    const unknown = () => {
      const candidates = claims.filter(
        (a) =>
          a.clause === c.id &&
          a.quote === c.quote &&
          !hostile(q) &&
          !hostile(a.label) &&
          a.kind !== 'context' &&
          meaningfulStatement(a.label) && a.label === redactPrivate(a.label) &&
          compatibleModelClaim(q, a.label, a.mode) && groundedModelLabel(q, a.label),
      )
      for (const a of candidates) add('ai:' + a.label.toLowerCase(), a.label, a.mode, 'review', a.kind, true)
      if (!candidates.length && (legacy || strongProjectStatement(withoutPrivate(c.quote)) || reply))
        add('other:' + c.id, q, 'context', 'review', 'context', true)
    }
    if (hostile(q) || (neg && conditional) || (/\bnot\b/i.test(q) && !neg && !/not decided/i.test(q))) {
      unknown()
      continue
    }
    if (/^(acceptance criteria|definition of done|acceptance test)\s*:\s*\S/i.test(q)) {
      add('acceptance:' + q.toLowerCase(), q, mode, status)
      continue
    }
    // Multi-clause direction changes cannot safely share one polarity.
    if (
      /\b(except|unless|however|but|yet|instead of|rather than)\b/i.test(q) ||
      (neg && /\band\b/i.test(q))
    ) {
      unknown()
      continue
    }
    if (/photographs|photos|content|copywriting/i.test(q) && /provide|suppl|owner|responsible/i.test(q)) {
      add(
        'content',
        q,
        'required',
        /not decided|who|unknown|undecided/i.test(q)
          ? 'missing'
          : neg || conditional || optional
            ? 'review'
            : status,
        /developer|you will/i.test(q) ? 'developer' : 'client',
      )
      continue
    }
    if (
      /\b(launch|deadline|due|delivery date|by (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))\b/i.test(
        q,
      )
    ) {
      add(
        'date',
        q,
        mode,
        neg || conditional || optional || !/[0-9]/.test(q) ? 'review' : status,
        'constraint',
      )
      continue
    }
    if (/(?:₹|\$|€|£|INR|USD|EUR|Rs\.?)\s*\d/i.test(q)) {
      add(
        'budget',
        q,
        'required',
        neg || conditional || optional || !/(budget|ceiling|cap|cost)/i.test(q) ? 'review' : status,
        'constraint',
      )
      continue
    }
    if (/\bpayments?\b|razorpay|checkout/i.test(q)) {
      add(
        'payment',
        q,
        mode,
        neg || /\b(want|need|include|accept|add|exclude|remove|no|without|require|allow)\b/i.test(q)
          ? status
          : 'review',
      )
      continue
    }
    if (/\b(bookings?|reservations?)\b/i.test(q)) {
      if (/digital menu and (?:a )?(?:table )?booking/i.test(q) && conditional && !neg)
        add('menu', 'Digital menu', 'required', 'confirmed')
      add(
        'booking',
        /digital menu and/i.test(q) ? q.slice(q.search(/(?:table )?booking/i)) : q,
        mode,
        /\b(include|need|want|build|allow|require|exclude|remove|no|dependent|conditional)\b/i.test(q)
          ? status
          : 'review',
      )
      continue
    }
    const pages = q.match(/\bwith (.+?) pages?\b/i)
    if (pages && !neg && !conditional && !optional && /need|want|build|create|require/i.test(q)) {
      add('objective', q, 'required', status, 'objective')
      for (const page of pages[1]
        .split(/,|\band\b/i)
        .map((s) => s.trim())
        .filter(Boolean))
        add('page:' + page.toLowerCase(), page + ' page', 'required', status)
      if (q.slice((pages.index ?? 0) + pages[0].length).replace(/[^\p{L}\p{N}]/gu, '').length)
        add(
          'other:' + c.id,
          'Review additional scope in this clause: ' + q,
          'context',
          'review',
          'context',
          true,
        )
      continue
    }
    if (/digital menu/i.test(q)) {
      add('menu', q, mode, status)
      continue
    }
    if (/^(we|client|developer|you) (will|must) /i.test(q)) {
      add('role:' + c.id, q, mode, status, /^(we|client)/i.test(q) ? 'client' : 'developer')
      continue
    }
    if (
      /^(?:please )?(?:include|add|remove|exclude|build|create|provide|we (?:need|want|do not want)|no)\s/i.test(
        q,
      ) ||
      conditional ||
      optional
    ) {
      const key = l
        .replace(
          /^(please )?(include|add|remove|exclude|build|create|provide|we (need|want|do not want)|no)\s/,
          '',
        )
        .replace(/[.!?]$/, '')
      add('feature:' + key, q, mode, conditional || optional || / and |,/.test(l) ? 'review' : status)
      continue
    }
    unknown()
  }
  for (const r of items)
    if (
      items.some(
        (b) =>
          b !== r &&
          b.key === r.key &&
          (b.mode !== r.mode ||
            ((['date', 'budget', 'content'].includes(r.key) ||
              r.key.startsWith('owner:') ||
              r.key.startsWith('schedule:')) &&
              b.label !== r.label)),
      )
    )
      r.status = 'conflicting'
  if (items.length > 200) throw Error('Use at most 200 claims per request.')
  return items
}

// Re-derive literal interpretations from the cited clause without using model labels.
// A matching quote is necessary but insufficient to support a claim.
export function literalSupport(r: R, docs: Doc[]) {
  if (!exact(r.e, docs)) return false
  const doc = docs.find((d) => d.id === r.e.doc)!
  if (doc.origin === 'transcript' || hostile(r.e.quote)) return false
  if (!/[\p{L}\p{N}]/u.test(r.e.quote)) return false
  const parents = [...segment([doc]), ...spans([doc], true)]
    .filter(c => c.start <= r.e.start && c.end >= r.e.end)
  const matches = (candidate: R, parent: SourceSpan) =>
    candidate.e.start + parent.start === r.e.start &&
    candidate.e.end + parent.start === r.e.end &&
    candidate.status === 'confirmed' &&
    candidate.kind === r.kind &&
    candidate.mode === r.mode &&
    candidate.label === r.label &&
    (candidate.key === r.key || (candidate.key.startsWith('role:') && r.key.startsWith('role:')))
  // Keep the parent context and replay the exact span, rather than testing a detached substring.
  return parents.some(parent => {
    const isolated = { ...doc, text: parent.quote }
    return extract([isolated], 'V1', 0, undefined, false, true).some(r => matches(r, parent)) ||
      (parent.start === r.e.start && parent.end === r.e.end &&
        extract([isolated], 'V1', 0, undefined, true).some(r => matches(r, parent)))
  })
}

function refined(parent: SourceSpan) {
  const safe = redactPrivate(parent.quote)
  return hostile(safe) ||
    /\b(except|unless|not only|rather than|instead of|if|suppose)\b|\?/i.test(safe)
    ? [parent]
    : splitIndependent(parent)
}

export function coverageSpans(docs: Doc[], items: R[]) {
  const current = segment(docs).flatMap((parent) => {
    const children = refined(parent)
    if (children.length === 1) return children
    const spans = items.filter(
      (r) => r.e.doc === parent.doc && r.e.start >= parent.start && r.e.end <= parent.end,
    )
    const historical = spans.some(
      (r) => r.e.start === parent.start && r.e.end === parent.end && r.e.quote === parent.quote,
    )
    return historical
      ? [parent, ...children.filter((c) => spans.some((r) => r.e.start === c.start && r.e.end === c.end))]
      : children
  })
  const supported = new Set(current.map(c => c.id + ':' + c.end))
  const historical = spans(docs, true).flatMap(c => [c, ...refined(c)]).filter(c =>
    !supported.has(c.id + ':' + c.end) && items.some(r => r.e.clause === c.id && r.e.end === c.end && r.e.quote === c.quote),
  )
  return [...current, ...new Map(historical.map(c => [c.id + ':' + c.end, c])).values()]
}
