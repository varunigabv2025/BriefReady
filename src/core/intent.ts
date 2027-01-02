// Conservative lexical checks shared by offline extraction and the Gemini evidence gate.
export function exclusion(text: string) {
  return /\b(no|without|exclud(?:e|es|ed)|remove|do(?:es)? not|don['’]t|doesn['’]t|aren['’]t allowed|isn['’]t allowed|cannot|can['’]t|must not|not (?:allowed|required|permitted)|never|prohibit(?:s|ed)?|disallow(?:s|ed)?)\b/i.test(
    text,
  )
}
export function condition(text: string) {
  return /\b(if|conditional|dependent|subject to|provided that|only when|unless|only after)\b/i.test(text)
}
export function optionality(text: string) {
  return /\b(optional|possibly|maybe|might|could|nice to have)\b/i.test(text)
}

function numbers(text: string) {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((value) => value.replace(/,(?=\d{3}(?:\D|$))/g, ''))
}

export function compatibleModelClaim(quote: string, label: string, mode: string) {
  const uncertain = /\b(not decided|not yet (?:decided|agreed)|unknown|undecided)\b/i.test(quote)
  if (exclusion(quote) && !uncertain && mode !== 'excluded') return false
  if (condition(quote) !== (mode === 'conditional')) return false
  if (mode === 'excluded' && !exclusion(quote)) return false
  if (optionality(quote) && mode === 'required') return false
  if (exclusion(label) && !exclusion(quote)) return false
  if (mode === 'excluded' && /^(?:please\s+)?(?:enable|allow|include|add|accept)\b/i.test(label.trim()))
    return false
  const quoteNumbers = numbers(quote)
  if (!numbers(label).every((n) => quoteNumbers.includes(n))) return false
  const sourceCurrencies = quote.match(/[$€₹£]|\b(?:USD|EUR|INR|GBP)\b/gi) ?? []
  return (label.match(/[$€₹£]|\b(?:USD|EUR|INR|GBP)\b/gi) ?? []).every((currency) =>
    sourceCurrencies.some((c) => c.toUpperCase() === currency.toUpperCase()),
  )
}

export type SourceIntent = 'project request' | 'requirements document' | 'client feedback' |
  'project meeting notes' | 'event invitation or reminder' | 'promotional email' |
  'general announcement' | 'unrelated or insufficient' | 'mixed'

const headline = /^(?:subject:|from:|to:|sent:|date:|cc:|https?:\/\/|thanks\b|thank you\b|best regards\b|regards\b|cheers\b|sent from\b|unsubscribe\b)/i
const event = /\b(?:reminder|invitation|rsvp|orientation|hackathon|webinar|conference|invite(?:d|s)?|join us)\b/i
const promotion = /\b(?:sale|limited.time offer|promot(?:ion|ional)|discount|coupon|promo code|shop now|special offer)\b/i
const announcement = /\b(?:announcement|notice to|announcing|heads up|office will be closed|service advisory)\b/i
const notes = /\b(?:meeting notes|minutes|decision log|action items|meeting decisions)\b/i
const specs = /\b(?:requirements document|project requirements|product requirements|project brief|scope of work|specification)\b/i
const feedback = /\b(?:client feedback|scope change|change request|client update|client reply|revised scope)\b/i
const nonProject = /^(?:(?:please )?(?:join|rsvp|register|bring|check in|attend|click|subscribe|shop|claim|follow|use (?:this|the) (?:link|passcode)|reply to (?:this|the) email)\b|(?:you are|you['’]re) invited\b)|\b(?:register to attend|doors open|starts at|unsubscribe|add to your calendar)\b/i
const recipientInstruction = /^(?:please )?(?:(?:do not |don['’]t )?(?:share|forward|reply to|use) (?:this (?:email|invitation|message)|the meeting link)|(?:include|enter|send|provide) (?:the |your )?(?:access token|password|passcode|student ID|meeting code) (?:in (?:your|the) reply|at check.in|when (?:you |checking)))/i
const work = /^(?:(?:please )?(?:build|develop|design|implement|create|deliver|add|include|enable|disable|exclude|remove|support|show|display|provide|publish|allow|link|update|replace|switch|fix|no|without|optional|do not)\b|(?:we|the client|our team|i)\s+(?:(?:might|may|will)\s+)?(?:need|want|require|decided|agreed|have not decided|haven['’]t decided|do not|don['’]t|are unsure)\b)|\b(?:acceptance criteria|definition of done|acceptance test)\s*:/i
const software = /\b(?:project|site|website|app|application|portal|dashboard|system|platform|product|api|interface|page|developers?|users?|visitors?|customers?|client|release|feature|booking|reservations?|checkout|payments?|search)\b/i
const obligation = /\b(?:must|shall|should|will|can)\s+(?:be able to\s+)?(?:display|show|support|deliver|allow|enable|exclude|return|send|receive|store|retain|register|view|include|encrypt|upload|download|provide|open|access|process|report|publish|search|track|submit|export|notify|list|book|save|print|generate|validate|filter|approve|reject)\b/i
const projectDetails = /\b(?:budget|delivery date|deadline|launch|ready|delivered|completed|shipped|release date|go.live|not (?:yet )?(?:been )?(?:finalized|confirmed|set|agreed)|photos|photographs|booking|reservations?)\b/i
const projectCommitment = /^(?:(?:(?:it|the (?:website|site|project|app|system)) )?(?:must |should |will )?(?:be )?(?:ready|delivered|completed|shipped|launched|released) (?:before|by|on)\b|launch\b|(?:(?:our|the|project) )?(?:budget|delivery deadline|delivery date)\b|(?:booking|reservations?) (?:is|are) (?:conditional|dependent)|(?:we|the client|client|the developer|developer|you) (?:will|must|shall) (?:provide|prepare|supply|write|create)\b)/i
const actor = /\b(?:users?|students?|visitors?|customers?|staff|admins?|operators?)\b/i
const deliveryObject = /\b(?:discount codes?|website|site|portal|app|application|dashboard|platform|software|system|feature|api|search|page|form|interface|database|integration|automation)\b/i
const statedEvent = /^(?:the )?(?:event|festival|conference|workshop|training|inspection|appointment|meeting|orientation|webinar|venue|schedule|.+? dates?) (?:is|are|will\b|starts?\b|takes?\b|has\b|have\b)/i

export function cleanStatement(text: string) {
  return text.replace(/^\s*(?:(?:[-•*]|\d+[.)])\s+)?[^\p{L}\p{N}\p{Sc}]+(?=[\p{L}\p{N}\p{Sc}])/u, '')
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()
}

export function sourceGenre(name: string, text: string): SourceIntent {
  const source = name + '\n' + text
  if (notes.test(source)) return 'project meeting notes'
  if (feedback.test(source)) return 'client feedback'
  if (specs.test(source)) return 'requirements document'
  if (promotion.test(source)) return 'promotional email'
  if (event.test(source)) return 'event invitation or reminder'
  if (announcement.test(source)) return 'general announcement'
  return 'unrelated or insufficient'
}

export function strongProjectStatement(text: string) {
  const q = cleanStatement(text)
  if (!meaningfulStatement(q) || headline.test(q) || nonProject.test(q) || recipientInstruction.test(q) || statedEvent.test(q)) return false
  // A request to attend, register for, or participate in an event is addressed to the recipient.
  if (/^(?:please )?(?:build|create|add|include|do) (?:it|this|that)\W*$/i.test(q)) return false
  if (/^(?:we|i) (?:need|want) to (?:join|register|attend|participate|remind|invite)\b/i.test(q)) return false
  return work.test(q) || projectCommitment.test(q) || (obligation.test(q) && (software.test(q) || actor.test(q))) ||
    (exclusion(q) && software.test(q))
}

export function meaningfulStatement(text: string) {
  return (text.match(/\p{L}[\p{L}\p{N}'’-]*/gu) ?? []).length >= 2 &&
    !/^\s*[\w.-]+\s*[=&]/.test(text)
}

export function projectStatement(text: string, anchored: boolean, reply = false, relevantEvent = false) {
  const q = cleanStatement(text)
  if (!meaningfulStatement(q) || headline.test(q) || nonProject.test(q) || recipientInstruction.test(q)) return false
  if (statedEvent.test(q)) {
    return reply || relevantEvent || anchored &&
      /\b(?:not (?:yet )?(?:been )?(?:finalized|confirmed|set|agreed)|still undecided|to be confirmed)\b/i.test(q)
  }
  // A content handoff question needs a project in the same source.
  if (anchored && /^who (?:will|should) (?:supply|provide) (?:the )?(?:(?:website|site|page|project) )?(?:content|copywriting)\??$/i.test(q))
    return true
  return strongProjectStatement(q) || anchored && projectDetails.test(q) &&
    /\b(?:is|are|will|by|before|prefer|confirm|due)\b/i.test(q)
}

export const clearlyAboutDevelopment = (text: string) =>
  deliveryObject.test(text)

const grammatical = new Set(
  'a an the to on in and or for by of it is are be that we they their our must should shall will can only if enable add include exclude no do not need require want provide may would'.split(' '),
)

export function groundedModelLabel(quote: string, label: string) {
  const terms = (text: string) => (text.toLowerCase().match(/\p{L}+/gu) ?? [])
    .filter(word => !grammatical.has(word)).map(word => word.length > 4 ? word.replace(/s$/, '') : word)
  const source = new Set(terms(quote))
  const proposal = terms(label)
  // Polarity, numbers, and currencies are checked separately. Unfamiliar paraphrases stay unverified.
  return proposal.length > 0 && proposal.every(word => source.has(word))
}
