
import { describe, expect, it } from 'vitest'
import { messageFormatter } from '../../src/partner/messageFormatter'

type Questions = Parameters<typeof messageFormatter>[0]

const questions: Questions = [
  {
    id: 'Q-INTERNAL-001',
    question: 'What is the approved budget?',
    targets: ['R-INTERNAL-001'],
    rank: 9,
    why: 'INTERNAL-REASON-001',
    options: ['INTERNAL-OPTION-001'],
  },
  {
    id: 'Q-INTERNAL-002',
    question: 'What is the agreed launch date?',
    targets: ['R-INTERNAL-002'],
    rank: 1,
    why: 'INTERNAL-REASON-002',
    options: [],
  },
]

describe('messageFormatter', () => {
  it('generates WhatsApp formatting', () => {
    const output = messageFormatter(
      questions,
      'whatsapp',
    )

    expect(output).toContain('Hi!')
    expect(output).toContain('Thank you!')
    expect(output).not.toContain('Subject:')
  })

  it('generates professional email formatting', () => {
    const output = messageFormatter(
      questions,
      'email',
    )

    expect(output).toContain(
      'Subject: Project Clarifications',
    )

    expect(output).toContain('Hello,')
    expect(output).toContain('Kind regards')
  })

  it('preserves original question wording', () => {
    for (const channel of [
      'email',
      'whatsapp',
    ] as const) {
      const output = messageFormatter(
        questions,
        channel,
      )

      for (const item of questions) {
        expect(output).toContain(item.question)
      }
    }
  })

  it('preserves supplied order instead of sorting by rank', () => {
    const output = messageFormatter(
      questions,
      'email',
    )

    expect(
      output.indexOf(questions[0].question),
    ).toBeLessThan(
      output.indexOf(questions[1].question),
    )
  })

  it('numbers questions sequentially', () => {
    const output = messageFormatter(
      questions,
      'whatsapp',
    )

    expect(output).toContain(
      `1. ${questions[0].question}`,
    )

    expect(output).toContain(
      `2. ${questions[1].question}`,
    )
  })

  it('does not expose internal metadata', () => {
    for (const channel of [
      'email',
      'whatsapp',
    ] as const) {
      const output = messageFormatter(
        questions,
        channel,
      )

      for (const item of questions) {
        expect(output).not.toContain(item.id)
        expect(output).not.toContain(item.why)

        for (const target of item.targets) {
          expect(output).not.toContain(target)
        }

        for (const option of item.options) {
          expect(output).not.toContain(option)
        }
      }
    }
  })

  it('returns empty output for empty input', () => {
    expect(
      messageFormatter([], 'email'),
    ).toBe('')

    expect(
      messageFormatter([], 'whatsapp'),
    ).toBe('')
  })

  it('preserves Unicode and special characters', () => {
    const question =
      'Is ₹25,000 approved for café design & development? தமிழ் 🚀'

    const data: Questions = [
      {
        ...questions[0],
        question,
      },
    ]

    expect(
      messageFormatter(data, 'email'),
    ).toContain(question)

    expect(
      messageFormatter(data, 'whatsapp'),
    ).toContain(question)
  })

  it('preserves multiline question text', () => {
    const question =
      'Which payment methods are approved?\nUPI or card?'

    const data: Questions = [
      {
        ...questions[0],
        question,
      },
    ]

    expect(
      messageFormatter(data, 'email'),
    ).toContain(question)
  })

  it('produces deterministic output', () => {
    for (const channel of [
      'email',
      'whatsapp',
    ] as const) {
      expect(
        messageFormatter(questions, channel),
      ).toBe(
        messageFormatter(questions, channel),
      )
    }
  })

  it('does not mutate input data', () => {
    const before = JSON.stringify(questions)

    messageFormatter(questions, 'email')
    messageFormatter(questions, 'whatsapp')

    expect(
      JSON.stringify(questions),
    ).toBe(before)
  })

  it('produces distinct channel formats', () => {
    expect(
      messageFormatter(questions, 'email'),
    ).not.toBe(
      messageFormatter(questions, 'whatsapp'),
    )
  })

  it('handles a single question correctly', () => {
    const output = messageFormatter(
      [questions[0]],
      'whatsapp',
    )

    expect(output).toContain(
      `1. ${questions[0].question}`,
    )

    expect(output).not.toContain(
      questions[1].question,
    )

    expect(output).not.toContain('2. ')
  })

  it('handles a large question collection', () => {
    const data: Questions = Array.from(
      { length: 100 },
      (_, index) => ({
        ...questions[0],
        id: `Q-${index + 1}`,
        question: `Clarification ${index + 1}?`,
      }),
    )

    const output = messageFormatter(
      data,
      'email',
    )

    expect(output).toContain(
      '1. Clarification 1?',
    )

    expect(output).toContain(
      '100. Clarification 100?',
    )

    const numberedLines =
      output.match(/^\d+\. Clarification \d+\?$/gm)

    expect(numberedLines).toHaveLength(100)
  })
})
