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
  if (condition(quote) && mode !== 'conditional') return false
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
