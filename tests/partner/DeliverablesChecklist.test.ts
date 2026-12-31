
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DeliverablesChecklist } from '../../src/partner/DeliverablesChecklist'

const items = [
  {
    id: 'DR1',
    label: 'Home page',
    blockers: [],
  },
  {
    id: 'DR2',
    label: 'Table booking',
    blockers: ['QR6'],
  },
  {
    id: 'DR3',
    label: 'Contact form',
    blockers: ['QR8', 'QR9'],
  },
]

function render(
  data = items,
  onCheck = vi.fn(),
) {
  return renderToStaticMarkup(
    createElement(DeliverablesChecklist, {
      items: data,
      onCheck,
    }),
  )
}

describe('DeliverablesChecklist', () => {
  it('renders all supplied deliverables', () => {
    const html = render()

    for (const item of items) {
      expect(html).toContain(item.label)
      expect(html).toContain(item.id)
    }
  })

  it('renders blocked and unblocked statuses', () => {
    const html = render()

    expect(html).toContain('Blocked')
    expect(html).toContain('Unblocked')
    expect(html).toContain(
      'No known dependency blockers.',
    )
  })

  it('displays outstanding question IDs', () => {
    const html = render()

    expect(html).toContain('Outstanding questions:')
    expect(html).toContain('QR6')
    expect(html).toContain('QR8')
    expect(html).toContain('QR9')
  })

  it('renders correct summary counts', () => {
    const html = render()

    expect(html).toMatch(
      /Total<\/div><strong[^>]*>3<\/strong>/,
    )

    expect(html).toMatch(
      /Unblocked<\/div><strong[^>]*>1<\/strong>/,
    )

    expect(html).toMatch(
      /Blocked<\/div><strong[^>]*>2<\/strong>/,
    )
  })

  it('renders an accessible checkbox for each item', () => {
    const html = render()

    const checkboxes =
      html.match(/type="checkbox"/g) ?? []

    expect(checkboxes).toHaveLength(items.length)

    for (const item of items) {
      expect(html).toContain(
        `aria-label="Request inspection for ${item.label} (${item.id})"`,
      )
    }
  })

  it('does not trigger inspection during rendering', () => {
    const onCheck = vi.fn()

    render(items, onCheck)

    expect(onCheck).not.toHaveBeenCalled()
  })

  it('renders a readable empty state', () => {
    const html = render([])

    expect(html).toContain(
      'No deliverables available',
    )

    expect(html).not.toContain('type="checkbox"')
  })

  it('does not present inspection as approval', () => {
    const html = render()

    expect(html).toContain(
      'It does not approve, complete or authorize work.',
    )

    expect(html).not.toContain(
      'Inspection requested.',
    )
  })

  it('reflects newly supplied deliverable data', () => {
    const updated = [
      {
        id: 'DR2',
        label: 'Table booking',
        blockers: [],
      },
    ]

    const html = render(updated)

    expect(html).toContain('Table booking')
    expect(html).not.toContain('QR6')
    expect(html).toContain(
      'No known dependency blockers.',
    )
  })

  it('escapes untrusted deliverable labels', () => {
    const html = render([
      {
        id: 'DR4',
        label: '<script>alert(1)</script>',
        blockers: [],
      },
    ])

    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})
