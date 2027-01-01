
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AcceptanceCriteriaPanel } from '../../src/partner/AcceptanceCriteriaPanel'

type Props = Parameters<
  typeof AcceptanceCriteriaPanel
>[0]

const items: Props['items'] = [
  {
    id: 'AC-R1',
    requirement: 'R1',
    test: 'Verify approved home page content.',
    origin: 'client',
  },
  {
    id: 'AC-R2',
    requirement: 'R2',
    test: 'Verify supplied menu prices.',
    origin: 'approved',
  },
  {
    id: 'AC-R3',
    requirement: 'R3',
    test: 'Verify valid booking requests.',
    origin: 'proposed',
  },
  {
    id: 'AC-R4',
    requirement: 'R4',
    test: 'Check invalid contact details.',
    origin: 'AI proposal',
  },
]

function render(
  data: Props['items'] = items,
  onApprove = vi.fn(),
) {
  return renderToStaticMarkup(
    createElement(AcceptanceCriteriaPanel, {
      items: data,
      onApprove,
      requirements: items.map((item, index) => ({ id: item.requirement, label: 'Named requirement ' + (index + 1) })),
    }),
  )
}

describe('AcceptanceCriteriaPanel', () => {
  it('renders all criterion IDs', () => {
    const html = render()

    for (const item of items) {
      expect(html).toContain(item.id)
    }
  })

  it('preserves requirement traceability', () => {
    const html = render()

    for (const item of items) {
      expect(html).toContain(
        `<span>${item.requirement}</span>`,
      )
    }
  })

  it('preserves supplied acceptance conditions', () => {
    const html = render()

    for (const item of items) {
      expect(html).toContain(item.test)
    }
  })

  it('distinguishes all four origin statuses', () => {
    const html = render()

    expect(html).toContain('Suggested')
    expect(html).toContain('Approval recorded')
    expect(html).toContain('From the client')
    expect(html).toContain('Suggested by AI')
  })

  it('allows recording client approval only for suggested checks', () => {
    const html = render()

    const buttons =
      html.match(/<button\b/g) ?? []

    expect(buttons).toHaveLength(1)

    expect(html).toContain(
      'aria-label="Record client approval for Named requirement 3 (AC-R3)"',
    )

    expect(html).not.toContain(
      'aria-label="Record client approval for Named requirement 1 (AC-R1)"',
    )

    expect(html).not.toContain(
      'aria-label="Record client approval for Named requirement 2 (AC-R2)"',
    )

    expect(html).not.toContain(
      'aria-label="Record client approval for Named requirement 4 (AC-R4)"',
    )
  })

  it('does not trigger approval during rendering', () => {
    const onApprove = vi.fn()

    render(items, onApprove)

    expect(onApprove).not.toHaveBeenCalled()
  })

  it('leads with requirement names and puts IDs under technical reference', () => {
    const html = render()
    expect(html).toContain('<h2>Named requirement 1</h2>')
    expect(html).toContain('<summary>Technical reference</summary>')
    expect(html).not.toContain('Total criteria')
  })

  it('renders a readable empty state', () => {
    const html = render([])

    expect(html).toContain(
      'No completion checks yet',
    )

    expect(html).not.toContain('<button')
  })

  it('reflects updated parent-supplied status', () => {
    const updated: Props['items'] = [
      {
        ...items[2],
        origin: 'approved',
      },
    ]

    const html = render(updated)

    expect(html).toContain(
      'Approval recorded',
    )

    expect(html).not.toContain('<button')
  })

  it('does not equate approval with verification', () => {
    const html = render()

    expect(html).toContain(
      'Record test results separately in the project brief.',
    )
  })

  it('escapes untrusted acceptance condition text', () => {
    const html = render([
      {
        id: 'AC-R5',
        requirement: 'R5',
        test: '<script>alert(1)</script>',
        origin: 'proposed',
      },
    ])

    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})
