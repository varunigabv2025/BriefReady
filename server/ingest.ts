import { createHash } from 'node:crypto'
import { transcribe, type Media } from './provider'
import { input, type Doc } from '../src/core/contracts'
import { documentFormat, importLimit, parseDocument } from '../src/core/documentImport'
function hasMp3Header(bytes: Buffer, hex: string) {
  return (
    hex.startsWith('494433') ||
    (bytes.length >= 3 &&
      bytes[0] === 0xff &&
      (bytes[1] & 0xe6) === 0xe2 &&
      (bytes[1] & 0x18) !== 0x08 &&
      (bytes[2] & 0xf0) !== 0xf0)
  )
}
export async function ingest(
  name: string,
  b: Buffer,
  consent: boolean,
  signal: AbortSignal,
  transcribeMedia: (media: Media, signal: AbortSignal) => ReturnType<typeof transcribe> = transcribe,
) {
  signal.throwIfAborted()
  if (!b.length || b.length > importLimit) throw Error()
  const ext = name.toLowerCase().split('.').pop()
  if (documentFormat(name)) {
    return parseDocument(name, new Uint8Array(b), signal, async (data) => {
      const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
      return pdf.getDocument({ data, stopAtErrors: true, useSystemFonts: false })
    })
  }
  const docs: Doc[] = []
  if (consent) {
    const hex = b.subarray(0, 16).toString('hex')
    const mimeType =
      ext === 'png' && hex.startsWith('89504e470d0a1a0a')
        ? 'image/png'
        : ['jpg', 'jpeg'].includes(ext || '') && hex.startsWith('ffd8ff')
          ? 'image/jpeg'
          : ext === 'wav' && hex.startsWith('52494646') && hex.includes('57415645')
            ? 'audio/wav'
            : ext === 'mp3' && hasMp3Header(b, hex)
              ? 'audio/mpeg'
              : ext === 'mp4' && hex.slice(8, 16) === '66747970'
                ? 'video/mp4'
                : ''
    if (!mimeType) throw Error()
    const result = await transcribeMedia({ data: b.toString('base64'), mimeType }, signal)
    const fingerprint = createHash('sha256').update(b).digest('hex')
    for (const [index, part] of result.segments.entries()) {
      const location = part.location.replace(/[\p{C}]/gu, ' ').slice(0, 48)
      if (part.text.trim())
        docs.push({
          id: crypto.randomUUID(),
          text: part.text,
          origin: 'transcript',
          name:
            name.slice(0, 88) +
            ' • AI transcript ' +
            (index + 1) +
            ' • ' +
            location +
            ' • SHA256 ' +
            fingerprint,
        })
    }
  }
  return input.parse(docs)
}
