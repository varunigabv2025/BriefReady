
import type { Partners } from '../core/adapters'
import { buildExportBlocks } from './exportShared'

// Escape Markdown punctuation in dynamic headings.
function escapeHeading(value: string): string {
  return value
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/[&<>]/g, char => {
      if (char === '&') return '&amp;'
      if (char === '<') return '&lt;'
      return '&gt;'
    })
    .replace(/[\\`*_{}\[\]()#+.!|~=\-]/g, '\\$&')
}

// Use a fence longer than any backtick sequence
// in the supplied text.
function literalBlock(value: string): string {
  const runs = value.match(/`+/g) ?? []

  const longest = runs.reduce(
    (max, run) => Math.max(max, run.length),
    0,
  )

  const fence = '`'.repeat(
    Math.max(3, longest + 1),
  )

  return [
    fence + 'text',
    value,
    fence,
  ].join('\n')
}

export const markdownExport: NonNullable<
  Partners['markdownExport']
> = brief => {
  const output: string[] = [
    `# ${escapeHeading(brief.title)}`,
    '',
    `**Version:** ${escapeHeading(brief.version)}`,
    '',
    '> Export of supplied brief data. This document does not independently verify requirements or authorize implementation.',
  ]

  for (const block of buildExportBlocks(brief)) {
    output.push(
      '',
      `## ${escapeHeading(block.heading)}`,
      '',
      literalBlock(block.body),
    )
  }

  return output.join('\n') + '\n'
}
