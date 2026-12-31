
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

    expect(html).toContain('Proposed')
    expect(html).toContain('User-approved')
    expect(html).toContain('Client-supplied')
    expect(html).toContain('AI proposal')
  })

  it('allows approval requests only for proposed criteria', () => {
    const html = render()

    const buttons =
      html.match(/<button\b/g) ?? []

    expect(buttons).toHaveLength(1)

    expect(html).toContain(
      'aria-label="Request approval for AC-R3"',
    )

    expect(html).not.toContain(
      'aria-label="Request approval for AC-R1"',
    )

    expect(html).not.toContain(
      'aria-label="Request approval for AC-R2"',
    )

    expect(html).not.toContain(
      'aria-label="Request approval for AC-R4"',
    )
  })

  it('does not trigger approval during rendering', () => {
    const onApprove = vi.fn()

    render(items, onApprove)

    expect(onApprove).not.toHaveBeenCalled()
  })

  it('renders correct summary counts', () => {
    const html = render()

    expect(html).toMatch(
      /Total criteria<\/div><strong[^>]*>4<\/strong>/,
    )

    for (const label of [
      'Proposed',
      'User-approved',
      'Client-supplied',
      'AI proposals',
    ]) {
      expect(html).toMatch(
        new RegExp(
          `${label}</div><strong[^>]*>1</strong>`,
        ),
      )
    }
  })

  it('renders a readable empty state', () => {
    const html = render([])

    expect(html).toContain(
      'No acceptance criteria available',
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
      'Recorded as user-approved.',
    )

    expect(html).not.toContain('<button')
  })

  it('does not equate approval with verification', () => {
    const html = render()

    expect(html).toContain(
      'Approval does not prove that an acceptance condition has passed.',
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
