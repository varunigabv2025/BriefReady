import { expect, test } from 'vitest'
import { brief, create, derive, head, propose } from '../src/core/engine'
import { exact, literalSupport } from '../src/core/evidence'
import { partner } from '../src/partner'

const project = (text: string) => create([
  { id: 'source', name: 'Client request', origin: 'text', text },
], 'Example')

test.each([
  ['Who will provide the photos?', 'photographs', /menu|content/i],
  ['Who will supply the content?', 'content', /menu|photo/i],
])('ownership stays within the requested material: %s', (input, subject, unrelated) => {
  const session = project('Build a clinic website. Our budget is ₹30,000. Launch by July 12. ' + input)
  const questions = derive(head(session)).questions
  expect(questions).toHaveLength(1)
  const [q] = questions
  expect(q.question).toBe('Who supplies the ' + subject + '?')
  expect(q.options).toHaveLength(2)
  expect([q.question, ...q.options].join(' ')).not.toMatch(unrelated)
  for (const reply of q.options) {
    const change = propose(session, reply, q.id.slice(1))
    expect(change.items[0].after.key).toBe('content')
    expect(change.items[0].after.status).toBe('confirmed')
  }
  expect(brief(session).sections.Questions).toBe(q.question)
  expect(partner.messageFormatter(questions, 'email')).toContain(q.question)
})

test.each(['Razorpay', 'SMS reminders', 'analytics'])('retains the named condition for %s', feature => {
  const session = project('Build a portal. Include ' + feature + ' only if finance approves. Budget is 5,000 INR. Launch by July 12.')
  const version = head(session)
  const budget = version.items.find(item => item.key === 'budget')!
  expect(budget.status).toBe('confirmed')
  expect(exact(budget.e, version.docs)).toBe(true)
  expect(literalSupport(budget, version.docs)).toBe(true)
  const questions = derive(version).questions
  expect(questions).toHaveLength(1)
  expect(questions[0].question).toContain(feature)
  expect(questions[0].question).toBe('Has finance approved ' + feature + '?')
  expect(questions[0].options).toEqual([])
  expect(questions[0].question).not.toMatch(/release|funding|online payments/i)
})

test('budget conditions use the stated currency and leave exclusions alone', () => {
  const session = project('Build a website. No online payments. Include booking only if it fits the budget. Budget is 5000 INR. Launch January 10.')
  const questions = derive(head(session)).questions
  expect(questions).toHaveLength(1)
  expect(questions[0].question).toContain('5000 INR')
  expect(questions[0].question).not.toMatch(/payment|first release|more funding/i)
})

test.each(['Budget is 5000 INR?', 'Budget is approximately 5000 INR.', 'Budget is 5000 INR if approved.'])(
  'does not confirm uncertain amounts: %s', input => {
    const version = head(project('Build a website. ' + input))
    expect(version.items.some(r => r.key === 'budget' && r.status === 'confirmed')).toBe(false)
  },
)

test('opposing payment statements produce one neutral decision', () => {
  const session = project('Build a shop. No online payments. Include online payments. Budget is $500. Launch January 10.')
  const questions = derive(head(session)).questions
  expect(questions).toHaveLength(1)
  expect(questions[0].question).toContain('instructions differ')
  expect(questions[0].options).toEqual([])
})

test('an isolated handoff question does not create a project', () => {
  expect(() => project('Who will supply the content?')).toThrow('No project requirements found')
})
