
import type { Partners } from '../core/adapters'
import { buildExportBlocks } from './exportShared'

const separator = '='.repeat(60)
const sectionSeparator = '-'.repeat(60)

export const textExport: NonNullable<
  Partners['textExport']
> = brief => {
  const output: string[] = [
    separator,
    brief.title,
    `Version: ${brief.version}`,
    separator,
    '',
    'Export of supplied brief data.',
    'This document does not independently verify',
    'requirements or authorize implementation.',
  ]

  for (const block of buildExportBlocks(brief)) {
    output.push(
      '',
      sectionSeparator,
      block.heading,
      sectionSeparator,
      block.body,
    )
  }

  return output.join('\n') + '\n'
}
