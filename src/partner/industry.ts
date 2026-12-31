import type { V } from '../core/contracts'
import type { Partners } from '../core/adapters'
import { partner } from './index'

const industries = ['restaurant', 'retail', 'education', 'healthcare', 'portfolio'] as const
export type Industry = (typeof industries)[number] | 'general'
export type IndustryChoice = Industry | 'auto'
export const industryOptions: readonly IndustryChoice[] = ['auto', 'general', ...industries]

const signals: Record<(typeof industries)[number], RegExp> = {
  restaurant: /\b(?:restaurants?|caf[eé]s?|food menu|menu photos|table reservations?)\b/i,
  retail: /\b(?:e[- ]?commerce|online (?:shop|store)|product catalog(?:ue)?|shopping cart|retail(?:er)?)\b/i,
  education: /\b(?:schools?|universit(?:y|ies)|colleges?|education|course website|learning studio|course enrolment)\b/i,
  healthcare: /\b(?:clinics?|hospitals?|healthcare|dent(?:al|ists?)|doctor(?:s)? availability|patient appointments?)\b/i,
  portfolio: /\b(?:portfolio|photography studio|design portfolio)\b/i,
}

/** Conservative context inference: ties and unfamiliar domains use general wording. */
export function detectIndustry(version: Pick<V, 'docs'>, name = ''): Industry {
  // Exclusions such as “No online store” do not establish a retail project.
  const source = version.docs.flatMap(doc => doc.text.split(/[.!?;\n]+/))
    .filter(clause => !/^\s*(?:no\b|exclude\b|do not\b|(?:we|the client) (?:do not|don't)\b)/i.test(clause))
  const context = [name, ...source].join('\n')
  const matched = industries.filter(industry => signals[industry].test(context))
  return matched.length === 1 ? matched[0] : 'general'
}

type Question = Parameters<Partners['messageFormatter']>[0][number]

const questionWords = new Set(
  'a an and are be can do does for how if in is it may of on or should so that the they to what when which who will would'.split(' '),
)
function topicWords(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !questionWords.has(word))
}

/** Only augment a decision that the core already emitted. Never alter its ID, rank or wording. */
export function contextualQuestion(
  question: Question,
  version: V,
  industry: Industry,
): string | undefined {
  if (industry === 'general') return undefined
  const requirement = version.items.find(item => 'Q' + item.id === question.id)
  // Never change the focus of conditional scope, contradictions, unsupported interpretations
  // or explicit exclusions. The canonical question remains the only actionable decision.
  if (requirement && (requirement.status === 'conflicting' ||
      requirement.mode === 'conditional' || requirement.mode === 'excluded' ||
      requirement.status === 'confirmed' || requirement.status === 'unsupported')) return undefined
  let key = requirement?.key ?? (['Qbudget', 'Qdate'].includes(question.id) ? question.id.slice(1) : '')
  if (key === 'booking' && requirement && industry === 'restaurant' &&
      /\b(?:table|restaurant|reservation)\b/i.test(requirement.e.quote)) key = 'reservations'
  if (key === 'booking' && requirement && industry === 'healthcare' &&
      /\b(?:appointment|patient|doctor|clinic)\b/i.test(requirement.e.quote)) key = 'appointments'
  const wording = partner.templates.find(template => template.industry === industry && template.key === key)?.question
  if (!wording || wording.trim().toLowerCase() === question.question.trim().toLowerCase()) return undefined

  const proposedTopics = topicWords(wording)
  const exclusions = version.items.filter(item => item.mode === 'excluded')
  const excludedTopics = new Set(exclusions.flatMap(item => topicWords(item.label)))
  if (proposedTopics.some(topic => excludedTopics.has(topic))) return undefined

  // With exclusions, keep scoped wording within the canonical question even when the
  // original source also mentions other topics. Global budget and date questions have no source clause.
  if (requirement) {
    const grounding = exclusions.length ? question.question : question.question + ' ' + requirement.e.quote
    const supportedTopics = new Set(topicWords(grounding))
    if (proposedTopics.some(topic => !supportedTopics.has(topic))) return undefined
  }
  return wording
}
