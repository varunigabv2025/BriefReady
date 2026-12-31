
import { describe, expect, test } from 'vitest'
import { markdownExport } from '../../src/partner/markdownExport'
import { textExport } from '../../src/partner/textExport'
import { brief } from './fixtures'
import type { Partners } from '../../src/core/adapters'

type ExportBrief = Parameters<Partners['markdownExport']>[0]

const exporters = [
  ['Markdown', markdownExport],
  ['Text', textExport],
] as const

describe.each(exporters)('%s export', (_, exportBrief) => {
  test('preserves project title and version', () => {
    const output = exportBrief(brief)

    expect(output).toContain(brief.title)
    expect(output).toContain('V2')
    expect(output).toContain('Review required')
  })

  test('preserves budget and preferred launch date', () => {
    const output = exportBrief(brief)

    expect(output).toContain('₹25,000')
    expect(output).toContain('January 25')
    expect(output).toContain('preferred launch date')
    expect(output).toContain('Status: unclear')
  })

  test('preserves every supplied section', () => {
    const output = exportBrief(brief)

    for (const body of Object.values(brief.sections)) {
      expect(output).toContain(body)
    }
  })

  test('preserves all requirement IDs and labels', () => {
    const output = exportBrief(brief)

    for (const r of brief.requirements) {
      expect(output).toContain(`Requirement ID: ${r.id}`)
      expect(output).toContain(`Label: ${r.label}`)
      expect(output).toContain(`Key: ${r.key}`)
      expect(output).toContain(`Kind: ${r.kind}`)
    }
  })

  test('preserves conditional scope', () => {
    const output = exportBrief(brief)

    expect(output).toContain(
      'Table booking is still dependent on the budget.',
    )

    expect(output).toContain('Modality: conditional')
  })

  test('preserves all supported modalities', () => {
    const modes = [
      'required',
      'excluded',
      'conditional',
      'optional',
      'context',
    ] as const

    const input: ExportBrief = {
      ...brief,
      requirements: modes.map((mode, index) => ({
        ...brief.requirements[0],
        id: `MODE-${index}`,
        mode,
      })),
    }

    const output = exportBrief(input)

    for (const mode of modes) {
      expect(output).toContain(`Modality: ${mode}`)
    }
  })

  test('preserves all requirement statuses', () => {
    const statuses = [
      'confirmed',
      'unclear',
      'missing',
      'conflicting',
      'unsupported',
      'review',
    ] as const

    const input: ExportBrief = {
      ...brief,
      requirements: statuses.map((status, index) => ({
        ...brief.requirements[0],
        id: `STATUS-${index}`,
        status,
      })),
    }

    const output = exportBrief(input)

    for (const status of statuses) {
      expect(output).toContain(`Status: ${status}`)
    }
  })

  test('preserves complete requirement evidence', () => {
    const output = exportBrief(brief)

    for (const r of brief.requirements) {
      expect(output).toContain(
        `Evidence document: ${r.e.doc}`,
      )

      expect(output).toContain(
        `Evidence clause: ${r.e.clause}`,
      )

      expect(output).toContain(
        `Evidence version: ${r.e.version}`,
      )

      expect(output).toContain(
        `Source span: [${r.e.start}, ${r.e.end})`,
      )

      expect(output).toContain(
        `Exact match: ${r.e.exact}`,
      )

      expect(output).toContain(
        `Semantic classification: ${r.e.semantic}`,
      )

      expect(output).toContain(
        `Source quote: ${r.e.quote}`,
      )
    }
  })

  test('preserves original and revised payment scope', () => {
    const output = exportBrief(brief)

    expect(output).toContain(
      'We do not want online payments.',
    )

    expect(output).toContain(
      'Please include Razorpay payments now.',
    )
  })

  test('preserves unaccounted source clauses', () => {
    const output = exportBrief(brief)

    const unaccounted = brief.coverage.filter(
      c => c.result === 'unaccounted',
    )

    expect(unaccounted.length).toBeGreaterThan(0)

    for (const c of unaccounted) {
      expect(output).toContain(c.clause.id)
      expect(output).toContain(c.clause.quote)
    }

    expect(output).toContain('Requirement IDs: None')
    expect(output).toContain('Coverage result: unaccounted')
  })

  test('preserves acceptance criteria and origin', () => {
    const output = exportBrief(brief)

    for (const c of brief.criteria) {
      expect(output).toContain(`Criterion ID: ${c.id}`)
      expect(output).toContain(
        `Requirement ID: ${c.requirement}`,
      )
      expect(output).toContain(c.test)
      expect(output).toContain(`Origin: ${c.origin}`)
    }
  })

  test('preserves every acceptance origin', () => {
    const origins = [
      'proposed',
      'approved',
      'client',
      'AI proposal',
    ] as const

    const input: ExportBrief = {
      ...brief,
      criteria: origins.map((origin, index) => ({
        ...brief.criteria[0],
        id: `AC-TEST-${index}`,
        origin,
      })),
    }

    const output = exportBrief(input)

    for (const origin of origins) {
      expect(output).toContain(`Origin: ${origin}`)
    }
  })

  test('preserves readiness and blocker IDs', () => {
    const output = exportBrief(brief)

    expect(output).toContain('Ready: 5')
    expect(output).toContain('Total: 7')
    expect(output).toContain('Blockers: QR6, QR9')
    expect(output).toContain('No known blockers')
    expect(output).toContain(
      'Readiness does not authorize work.',
    )
  })

  test('handles empty collections and zero readiness', () => {
    const input: ExportBrief = {
      title: 'Empty brief',
      version: 'V0',
      sections: {},
      requirements: [],
      criteria: [],
      coverage: [],
      readiness: {
        ready: 0,
        total: 0,
        deliverables: [],
      },
    }

    const output = exportBrief(input)

    expect(output).toContain('Empty brief')
    expect(output).toContain('V0')
    expect(output).toContain('No requirements supplied.')
    expect(output).toContain(
      'No acceptance criteria supplied.',
    )
    expect(output).toContain(
      'No coverage records supplied.',
    )
    expect(output).toContain('No deliverables supplied.')
    expect(output).toContain('Ready: 0')
    expect(output).toContain('Total: 0')
    expect(output).not.toMatch(/NaN|Infinity|undefined/)
  })

  test('preserves Unicode and multiline content', () => {
    const content = 'தமிழ்\nCafé\n₹25,000\n🚀'

    const input: ExportBrief = {
      ...brief,
      sections: {
        ...brief.sections,
        'User notes (unverified)': content,
      },
    }

    expect(exportBrief(input)).toContain(content)
  })

  test('produces deterministic output', () => {
    expect(exportBrief(brief)).toBe(exportBrief(brief))
  })

  test('does not mutate the supplied brief', () => {
    const before = JSON.stringify(brief)

    exportBrief(brief)

    expect(JSON.stringify(brief)).toBe(before)
  })

  test('preserves empty supplied sections', () => {
    const input: ExportBrief = {
      ...brief,
      sections: {
        'Empty section': '',
      },
    }

    const output = exportBrief(input)

    expect(output).toContain('Brief section: Empty section')
  })
})

describe('Format-specific behavior', () => {
  test('Markdown produces document headings', () => {
    const output = markdownExport(brief)

    expect(output.startsWith('# ')).toBe(true)
    expect(output).toContain('**Version:** V2')
    expect(output).toContain('## Requirement register')
  })

  test('Markdown protects dynamic headings', () => {
    const input: ExportBrief = {
      ...brief,
      title: '<script>alert(1)</script>',
      sections: {
        'Notes\n# Fake heading': 'Example',
      },
    }

    const output = markdownExport(input)

    expect(output).not.toContain('<script>')
    expect(output).toContain('&lt;script&gt;')
    expect(output).not.toContain('\n# Fake heading')
  })

  test('Markdown safely contains embedded backticks', () => {
    const content = 'Before\n````\n<script>x</script>\nAfter'

    const input: ExportBrief = {
      ...brief,
      sections: {
        Notes: content,
      },
    }

    const output = markdownExport(input)

    expect(output).toContain(
      '`````text\n' + content + '\n`````',
    )
  })

  test('Text uses plain document formatting', () => {
    const output = textExport(brief)

    expect(output.startsWith('='.repeat(60))).toBe(true)
    expect(output).toContain('Version: V2')
    expect(output).not.toContain('**Version:**')
    expect(output).not.toContain('## Requirement register')
  })

  test('both formats preserve equivalent data', () => {
    const markdown = markdownExport(brief)
    const text = textExport(brief)

    expect(markdown).not.toBe(text)

    for (const r of brief.requirements) {
      expect(markdown).toContain(r.label)
      expect(text).toContain(r.label)
      expect(markdown).toContain(r.e.quote)
      expect(text).toContain(r.e.quote)
    }
  })
})
