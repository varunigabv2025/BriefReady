
import type { Partners } from '../core/adapters'

type MessageFormatter = NonNullable<
  Partners['messageFormatter']
>

export const messageFormatter: MessageFormatter = (
  questions,
  channel,
) => {
  if (questions.length === 0) {
    return ''
  }

  const numberedQuestions = questions
    .map(
      (item, index) =>
        `${index + 1}. ${item.question}`,
    )
    .join('\n\n')

  if (channel === 'whatsapp') {
    return [
      'Hi!',
      'Could you please clarify the following project details?',
      numberedQuestions,
      'Thank you!',
    ].join('\n\n')
  }

  return [
    'Subject: Project Clarifications',
    'Hello,',
    'Could you please clarify the following project details?',
    numberedQuestions,
    'Thank you for your time.',
    'Kind regards',
  ].join('\n\n')
}
