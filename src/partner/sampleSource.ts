import type { Doc } from '../core/contracts'
import { partner } from './index'

export const samplePrefix = 'Sample request • '
export function sampleSourceName(doc: Doc): string {
  if (doc.origin !== 'text' || !doc.name.startsWith(samplePrefix)) return ''
  const name = doc.name.slice(samplePrefix.length)
  return name === 'Saffron Table' || partner.samples.some(item => item.name === name) ? name : ''
}
