
import type { Partners } from '../core/adapters'

type ExportBrief = Parameters<Partners['markdownExport']>[0]

export type ExportBlock = {
  heading: string
  body: string
}

export function buildExportBlocks(
  brief: ExportBrief,
): ExportBlock[] {
  const blocks: ExportBlock[] = []

  // Preserve every supplied section.
  for (const [heading, body] of Object.entries(
    brief.sections,
  )) {
    blocks.push({
      heading: `Brief section: ${heading}`,
      body,
    })
  }

  // Preserve structured requirements and evidence.
  blocks.push({
    heading: 'Requirement register',
    body: brief.requirements.length
      ? brief.requirements
          .map(r =>
            [
              `Requirement ID: ${r.id}`,
              `Key: ${r.key}`,
              `Label: ${r.label}`,
              `Status: ${r.status}`,
              `Modality: ${r.mode}`,
              `Kind: ${r.kind}`,
              `Evidence document: ${r.e.doc}`,
              `Evidence clause: ${r.e.clause}`,
              `Evidence version: ${r.e.version}`,
              `Source span: [${r.e.start}, ${r.e.end})`,
              `Exact match: ${r.e.exact}`,
              `Semantic classification: ${r.e.semantic}`,
              `Source quote: ${r.e.quote}`,
            ].join('\n'),
          )
          .join('\n\n')
      : 'No requirements supplied.',
  })

  // Preserve acceptance criteria and origin.
  blocks.push({
    heading: 'Acceptance criteria register',
    body: brief.criteria.length
      ? brief.criteria
          .map(c =>
            [
              `Criterion ID: ${c.id}`,
              `Requirement ID: ${c.requirement}`,
              `Acceptance condition: ${c.test}`,
              `Origin: ${c.origin}`,
            ].join('\n'),
          )
          .join('\n\n')
      : 'No acceptance criteria supplied.',
  })

  // Preserve all source clauses, including
  // clauses without mapped requirements.
  blocks.push({
    heading: 'Source coverage register',
    body: brief.coverage.length
      ? brief.coverage
          .map(c =>
            [
              `Clause ID: ${c.clause.id}`,
              `Document ID: ${c.clause.doc}`,
              `Source span: [${c.clause.start}, ${c.clause.end})`,
              `Source quote: ${c.clause.quote}`,
              `Requirement IDs: ${
                c.requirements.length
                  ? c.requirements.join(', ')
                  : 'None'
              }`,
              `Coverage result: ${c.result}`,
            ].join('\n'),
          )
          .join('\n\n')
      : 'No coverage records supplied.',
  })

  // Preserve supplied readiness values.
  blocks.push({
    heading: 'Readiness summary',
    body: [
      `Ready: ${brief.readiness.ready}`,
      `Total: ${brief.readiness.total}`,
      'Readiness does not authorize work.',
    ].join('\n'),
  })

  // Preserve deliverable dependencies.
  blocks.push({
    heading: 'Deliverable register',
    body: brief.readiness.deliverables.length
      ? brief.readiness.deliverables
          .map(d =>
            [
              `Deliverable ID: ${d.id}`,
              `Label: ${d.label}`,
              `Blockers: ${
                d.blockers.length
                  ? d.blockers.join(', ')
                  : 'No known blockers'
              }`,
            ].join('\n'),
          )
          .join('\n\n')
      : 'No deliverables supplied.',
  })

  return blocks
}
