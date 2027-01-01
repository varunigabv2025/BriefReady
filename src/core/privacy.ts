// These are text ranges only. The application never dereferences document links.
const urls = /\b(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|www\.)[^\s<>"'“”`]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#][^\s<>"'“”`]*)?/gi
const emails = /[\w.+-]+@[\w.-]+\.\w+/gi
const credentials = /\b(?:authorization\s*[:=]\s*(?:bearer|basic)|bearer(?=\s+[a-z0-9_.+/=~-]*(?:[0-9]|[_.-][a-z0-9])))\s+[a-z0-9_.+/=~-]{6,}|\b(?:[a-z0-9]+[-_])*(?:api[-_ ]?key|access[-_ ]?token|auth(?:orization)?(?:[-_ ]?token)?|refresh[-_ ]?token|id[-_ ]?token|token|password|(?:oauth|authorization|invite|meeting)[-_ ]?code|client[-_ ]?secret|secret|signature|sig|session[-_ ]?id|passcode|otp|utm_[a-z_]+)\s*(?:[=:]|\bis\b)\s*(?:"[^"\r\n]*"|'[^'\r\n]*'|[^&\s,;<>]+)/gi
const identities = /[\w.+-]+@[\w.-]+\.\w+|\b(?:AIza[\w-]{20,}|gh[pousr]_[a-z0-9]{20,}|github_pat_[\w-]{20,}|eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+)|\+?\d[\d ()-]{8,}\d/gi

function replacePrivate(text: string, replacement: string) {
  const mask = (value: string) => replacement.repeat(value.length)
  return text.replace(emails, mask).replace(urls, (match) => {
    // Retain prose delimiters and URL boundaries while keeping UTF-16 offsets stable.
    const entity = match.replace(/[.,!?;:)\]]+$/, '')
    return mask(entity) + match.slice(entity.length)
  }).replace(credentials, (match) => {
    const field = match.replace(/[.,!?;]+$/, '')
    return mask(field) + match.slice(field.length)
  }).replace(identities, (match) =>
    /^(?:\d{4}-\d{2}-\d{2}|\d{4} \d{2} \d{2})$/.test(match) ? match : mask(match),
  )
}

export const redactPrivate = (text: string) => replacePrivate(text, '•')
export const withoutPrivate = (text: string) => replacePrivate(text, ' ')

export function redactBriefData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data, (_key, value: unknown) =>
    typeof value === 'string' ? redactPrivate(value) : value,
  )) as T
}
