import { describe, expect, it } from 'vitest'
import { parseDocument } from '../src/core/documentImport'

async function parseEmail(source: string) {
  return parseDocument(
    'Gmail message.eml',
    new TextEncoder().encode(source),
    new AbortController().signal,
    async () => { throw Error('PDF loader is not used for email.') },
  )
}

describe('email import normalization', () => {
  it('extracts and normalizes plain-text MIME bodies with subject attribution', async () => {
    const docs = await parseEmail(
      'From: client@example.invalid\r\nSubject:  Website request\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nBuild\u200b  a website.\r\n\r\n\r\nLaunch\u00ad soon.',
    )
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({
      name: 'Gmail message.eml · Website request',
      origin: 'parsed',
      text: 'Build a website.\n\nLaunch soon.',
    })
  })

  it('uses the plain-text part of multipart alternative messages', async () => {
    const docs = await parseEmail([
      'From: client@example.invalid',
      'Subject: Multipart request',
      'MIME-Version: 1.0',
      'Content-Type: multipart/alternative; boundary="part"',
      '',
      '--part',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      'Build a booking site.',
      '--part',
      'Content-Type: text/html; charset=UTF-8',
      '',
      '<p>Build a booking site.</p>',
      '--part--',
      '',
    ].join('\r\n'))
    expect(docs).toHaveLength(1)
    expect(docs[0].text).toBe('Build a booking site.')
  })
})
