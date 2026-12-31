import { input, Suggestions, type R, type Doc } from './contracts'
import { readings, splitIndependent, type SourceSpan } from './language'
import { exclusion, condition, optionality, compatibleModelClaim } from './intent'
export function segment(docs: Doc[]) {
  return docs.flatMap((d) =>
    Array.from(d.text.matchAll(/(?:[^.!?;\n]|(?<=\d)\.(?=\d))+(?:[.!?;]+|$)?/gu), (m) => {
      const quote = m[0].trim(),
        start = m.index! + m[0].indexOf(quote)
      return { id: d.id + '@' + start, doc: d.id, start, end: start + quote.length, quote }
    }).filter((c) => c.quote),
  )
}
export function exact(e: R['e'], docs: Doc[]) {
  return segment(docs.filter((d) => d.id === e.doc))
    .flatMap((c) => [c, ...refined(c)])
    .some((c) => c.id === e.clause && c.start === e.start && c.end === e.end && e.quote === c.quote)
}
export const hostile = (s: string) =>
  /ignore .*instructions|system prompt|developer message|reveal .*key|override .*rules|<script/i.test(s)
export function extract(ds: Doc[], version = 'V1', start = 0, ai?: unknown, legacy = false) {
  const docs = input.parse(ds),
    claims = ai ? Suggestions.parse(ai).claims : []
  const items: R[] = []
  for (const c of segment(docs).flatMap((c) => (legacy ? [c] : refined(c)))) {
    const q = c.quote,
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
          quote: q,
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
          a.quote === q &&
          !hostile(q) &&
          !hostile(a.label) &&
          compatibleModelClaim(q, a.label, a.mode),
      )
      for (const a of candidates) add('ai:' + a.label.toLowerCase(), a.label, a.mode, 'review', a.kind, true)
      if (!candidates.length) add('other:' + c.id, q, 'context', 'review', 'context', true)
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
  if (!items.length || items.length > 200) throw Error('Use 1–200 claims per request.')
  return items
}

// Re-derive literal interpretations from the cited clause without using model labels.
// A matching quote is necessary but insufficient to support a claim.
export function literalSupport(r: R, docs: Doc[]) {
  if (!exact(r.e, docs)) return false
  const doc = docs.find((d) => d.id === r.e.doc)!
  if (doc.origin === 'transcript' || hostile(r.e.quote)) return false
  if (!/[\p{L}\p{N}]/u.test(r.e.quote)) return false
  const parent = segment([doc]).find((c) => c.start <= r.e.start && c.end >= r.e.end)
  if (!parent) return false
  const matches = (candidate: R) =>
    candidate.e.start + parent.start === r.e.start &&
    candidate.e.end + parent.start === r.e.end &&
    candidate.status === 'confirmed' &&
    candidate.kind === r.kind &&
    candidate.mode === r.mode &&
    candidate.label === r.label &&
    (candidate.key === r.key || (candidate.key.startsWith('role:') && r.key.startsWith('role:')))
  // Keep the parent context and replay the exact span, rather than testing a detached substring.
  const isolated = { ...doc, text: parent.quote }
  return (
    extract([isolated]).some(matches) ||
    (parent.start === r.e.start &&
      parent.end === r.e.end &&
      extract([isolated], 'V1', 0, undefined, true).some(matches))
  )
}

function refined(parent: SourceSpan) {
  return hostile(parent.quote) ||
    /\b(except|unless|not only|rather than|instead of|if|suppose)\b|\?/i.test(parent.quote)
    ? [parent]
    : splitIndependent(parent)
}

export function coverageSpans(docs: Doc[], items: R[]) {
  return segment(docs).flatMap((parent) => {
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
}
