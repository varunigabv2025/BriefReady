import { unzipSync } from 'fflate'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { createHash } from 'node:crypto'
import PostalMime from 'postal-mime'
import { transcribe } from './provider'
import { input, type Doc } from '../src/core/contracts'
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
export async function ingest(name: string, b: Buffer, consent: boolean, signal: AbortSignal) {
  signal.throwIfAborted()
  if (!b.length || b.length > 5_000_000) throw Error()
  const ext = name.toLowerCase().split('.').pop()
  const docs: Doc[] = []
  function add(text: string, suffix = '', origin: Doc['origin'] = 'parsed') {
    if (text.trim()) docs.push({ id: crypto.randomUUID(), name: name + suffix, text, origin })
  }
  if (ext === 'pdf' && b.subarray(0, 5).toString() === '%PDF-') {
    const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const task = pdf.getDocument({ data: new Uint8Array(b), stopAtErrors: true, useSystemFonts: false })
    try {
      const doc = await task.promise
      if (doc.numPages > 50) throw Error()
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted()
        const content = await (await doc.getPage(i)).getTextContent()
        add(content.items.map((t) => ('str' in t ? t.str : '')).join(' '), ' • page ' + i)
      }
    } finally {
      await task.destroy()
    }
  } else if (ext === 'docx' || ext === 'pptx') {
    let total = 0
    const files = unzipSync(b, {
      filter: (f) => {
        if (
          !(ext === 'docx' ? f.name === 'word/document.xml' : /^ppt\/slides\/slide\d+\.xml$/.test(f.name))
        )
          return false
        total += f.originalSize
        if (total > 3e6) throw Error()
        return true
      },
    })
    for (const key of Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      signal.throwIfAborted()
      const xml = new TextDecoder('utf-8', { fatal: true }).decode(files[key])
      if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw Error()
      const tree = new XMLParser({
        preserveOrder: true,
        removeNSPrefix: true,
        parseTagValue: false,
        trimValues: false,
      }).parse(xml)
      let out = ''
      JSON.stringify(tree, (k, v) => {
        if (k === 'p') out += '\n'
        if (k === '#text') out += String(v)
        return v
      })
      add(out, ' • ' + key)
    }
  } else if (ext === 'eml' && /^(from|subject|to):/im.test(b.toString())) {
    const msg = await PostalMime.parse(b)
    add(msg.text || '')
  } else if (ext === 'txt') add(new TextDecoder('utf8', { fatal: true }).decode(b))
  else if (consent) {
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
    const result = await transcribe({ data: b.toString('base64'), mimeType }, signal)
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
