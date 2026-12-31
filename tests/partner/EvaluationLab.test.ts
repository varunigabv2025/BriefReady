
import { describe, expect, test } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { EvaluationLab } from '../../src/partner/EvaluationLab'
import { metrics } from './fixtures'

type Results = Record<string, number | null> | null

function renderLab(results: Results): string {
  return renderToStaticMarkup(
    createElement(EvaluationLab, { results }),
  )
}

describe('EvaluationLab', () => {
  test('renders the evaluation heading', () => {
    const html = renderLab(metrics)

    expect(html).toContain('Evaluation Lab')
    expect(html).toContain(
      'Review supplied evaluation metrics.',
    )
  })

  test('handles missing evaluation results', () => {
    const html = renderLab(null)

    expect(html).toContain('Not evaluated')
    expect(html).toContain(
      'No evaluation results have been supplied.',
    )
    expect(html).not.toContain('62.5%')
  })

  test('handles an empty results object', () => {
    const html = renderLab({})

    expect(html).toContain('No metrics supplied')
    expect(html).not.toContain('Not evaluated')
  })

  test('renders all supplied fixture metrics', () => {
    const html = renderLab(metrics)

    expect(html).toContain('Requirements F1')
    expect(html).toContain('Unrelated changes')
    expect(html).toContain('Unsupported claims')
    expect(html).toContain('Source coverage')
  })

  test('formats requirements F1 as a percentage', () => {
    const html = renderLab({
      requirementsF1: 0.625,
    })

    expect(html).toContain('62.5%')
    expect(html).toContain('Ratio metric')
  })

  test('formats unrelated changes as a count', () => {
    const html = renderLab({ unrelated: 2 })

    expect(html).toContain('Unrelated changes')
    expect(html).toContain('>2<')
    expect(html).toContain('Count')
    expect(html).not.toContain('200%')
  })

  test('preserves zero ratio values', () => {
    const html = renderLab({ unsupported: 0 })

    expect(html).toContain('>0%<')
    expect(html).not.toContain('Not available')
  })

  test('preserves zero count values', () => {
    const html = renderLab({ unrelated: 0 })

    expect(html).toContain('>0<')
    expect(html).not.toContain('Not available')
  })

  test('displays null metrics as unavailable', () => {
    const html = renderLab({ coverage: null })

    expect(html).toContain('Source coverage')
    expect(html).toContain('Not available')
    expect(html).not.toContain('>0%<')
  })

  test('handles a complete ratio', () => {
    const html = renderLab({ coverage: 1 })

    expect(html).toContain('>100%<')
    expect(html).not.toContain('Invalid metric value')
  })

  test('formats decimal percentages consistently', () => {
    const html = renderLab({
      requirementsF1: 0.123456,
    })

    expect(html).toContain('12.35%')
  })

  test('supports recognized precision and recall metrics', () => {
    const html = renderLab({
      requirementsPrecision: 0.8,
      requirementsRecall: 0.75,
      decisionsPrecision: 0.9,
      decisionsRecall: 0.6,
      regressionPrecision: 0.5,
      regressionRecall: 0.4,
    })

    expect(html).toContain('Requirements precision')
    expect(html).toContain('Requirements recall')
    expect(html).toContain('Decisions precision')
    expect(html).toContain('Decisions recall')
    expect(html).toContain('Regression precision')
    expect(html).toContain('Regression recall')

    for (const value of [80, 75, 90, 60, 50, 40]) {
      expect(html).toContain(`>${value}%<`)
    }
  })

  test('supports recognized evaluation rates', () => {
    const html = renderLab({
      quoteValidity: 0.9,
      semanticError: 0.1,
      relevance: 0.8,
      correctUpdates: 0.7,
    })

    expect(html).toContain('Quotation validity')
    expect(html).toContain('Semantic error')
    expect(html).toContain('Question relevance')
    expect(html).toContain('Correct updates')

    for (const value of [90, 10, 80, 70]) {
      expect(html).toContain(`>${value}%<`)
    }
  })

  test('preserves unknown metric keys and raw values', () => {
    const html = renderLab({
      customMetric: 0.75,
    })

    expect(html).toContain('customMetric')
    expect(html).toContain('>0.75<')
    expect(html).toContain('Unit unspecified')
    expect(html).not.toContain('75%')
  })

  test('handles unavailable unknown metrics', () => {
    const html = renderLab({
      customMetric: null,
    })

    expect(html).toContain('customMetric')
    expect(html).toContain('Not available')
    expect(html).toContain('Unit unspecified')
  })

  test('rejects ratios outside the valid range', () => {
    for (const value of [-0.1, 1.2]) {
      const html = renderLab({
        requirementsF1: value,
      })

      expect(html).toContain('Invalid metric value')
      expect(html).toContain(
        'Expected a finite ratio between 0 and 1.',
      )
    }
  })

  test('rejects negative and fractional counts', () => {
    for (const value of [-1, 1.5]) {
      const html = renderLab({
        unrelated: value,
      })

      expect(html).toContain('Invalid metric value')
      expect(html).toContain(
        'Expected a non-negative whole number.',
      )
    }
  })

  test('handles non-finite values defensively', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      const html = renderLab({
        requirementsF1: value,
        unrelated: value,
        customMetric: value,
      })

      expect(html).toContain('Invalid metric value')
      expect(html).not.toMatch(/NaN|Infinity/)
    }
  })

  test('does not invent missing metric fields', () => {
    const html = renderLab({
      unrelated: 3,
    })

    expect(html).toContain('Unrelated changes')
    expect(html).not.toContain('Requirements F1')
    expect(html).not.toContain('Source coverage')
    expect(html).not.toContain('Unsupported claims')
  })

  test('does not invent run metadata or targets', () => {
    const html = renderLab(metrics)

    expect(html).not.toContain('Target:')
    expect(html).not.toContain('Sample size:')
    expect(html).not.toContain('Evaluation date:')
    expect(html).not.toContain('Overall accuracy:')
  })

  test('provides accessible metric structure', () => {
    const html = renderLab(metrics)

    expect(html).toContain(
      'aria-label="Evaluation Lab"',
    )
    expect(html).toContain('role="list"')
    expect(html).toContain('role="listitem"')
    expect(html).toContain('aria-hidden="true"')
  })

  test('provides accessible empty states', () => {
    expect(renderLab(null)).toContain('role="status"')
    expect(renderLab({})).toContain('role="status"')
  })

  test('preserves supplied metric order', () => {
    const html = renderLab({
      unrelated: 2,
      requirementsF1: 0.625,
      coverage: null,
    })

    expect(
      html.indexOf('Unrelated changes'),
    ).toBeLessThan(
      html.indexOf('Requirements F1'),
    )

    expect(
      html.indexOf('Requirements F1'),
    ).toBeLessThan(
      html.indexOf('Source coverage'),
    )
  })

  test('does not mutate frozen input', () => {
    const input = Object.freeze({
      requirementsF1: 0.625,
      unrelated: 2,
      coverage: null,
    })

    const before = JSON.stringify(input)

    renderLab(input)

    expect(JSON.stringify(input)).toBe(before)
  })

  test('renders deterministically', () => {
    expect(renderLab(metrics)).toBe(renderLab(metrics))
  })

  test('reflects updated supplied results', () => {
    const first = renderLab({
      requirementsF1: 0.5,
    })

    const second = renderLab({
      requirementsF1: 0.8,
    })

    expect(first).toContain('>50%<')
    expect(second).toContain('>80%<')
    expect(second).not.toContain('>50%<')
  })

  test('escapes untrusted metric names', () => {
    const html = renderLab({
      '<script>alert(1)</script>': 2,
    })

    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  test('handles inherited property names safely', () => {
    const html = renderLab({
      constructor: 2,
      toString: 3,
    })

    expect(html).toContain('constructor')
    expect(html).toContain('toString')
    expect(html).toContain('Unit unspecified')
  })

  test('includes evaluation scope disclaimer', () => {
    const html = renderLab(metrics)

    expect(html).toContain(
      'Displays supplied metrics only.',
    )
    expect(html).toContain(
      'No independent evaluation or overall accuracy calculation',
    )
    expect(html).toContain(
      'establish production readiness or authorize implementation.',
    )
  })
})
