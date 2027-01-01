import type { getDocument } from 'pdfjs-dist'
import { input, type Doc } from './contracts'

const formats = ['txt', 'pdf', 'docx', 'pptx', 'eml'] as const
type DocumentFormat = (typeof formats)[number]
type PdfLoader = ReturnType<typeof getDocument>

export const documentAccept = formats.map((format) => '.' + format).join(',')
export const importLimit = 5_000_000

export function normalizeEmailText(text: string) {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00ad\u034f\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
    .replace(/[\t\f\v ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function documentFormat(name: string): DocumentFormat | undefined {
  const extension = name.toLowerCase().split('.').pop()
  return formats.find((format) => extension === format)
}

export async function readPdfPages(task: PdfLoader, signal: AbortSignal): Promise<string[]> {
  const cancel = () => { void task.destroy().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    signal.throwIfAborted()
    const doc = await task.promise
    if (doc.numPages > 50) throw Error('Use a PDF of 50 pages or fewer.')
    const pages: string[] = []
    for (let number = 1; number <= doc.numPages; number++) {
      signal.throwIfAborted()
      const content = await (await doc.getPage(number)).getTextContent()
      pages.push(content.items.map((item) =>
        'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '',
      ).join(''))
    }
    return pages
  } finally {
    signal.removeEventListener('abort', cancel)
    await task.destroy().catch(() => {})
  }
}

export async function parseDocument(
  name: string,
  bytes: Uint8Array,
  signal: AbortSignal,
  openPdf: (data: Uint8Array) => Promise<PdfLoader>,
) {
  signal.throwIfAborted()
  if (!bytes.length || bytes.length > importLimit) throw Error('Choose a nonempty file up to 5 MB.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const format = documentFormat(name)
  const docs: Doc[] = []
  function add(text: string, suffix = '') {
    if (text.trim()) {
      docs.push({ id: crypto.randomUUID(), name: name.slice(0, 240 - suffix.length) + suffix, text, origin: 'parsed' })
    }
  }

  if (format === 'txt') {
    add(decoder.decode(bytes))
  } else if (format === 'pdf') {
    if (decoder.decode(bytes.subarray(0, 5)) !== '%PDF-') throw Error('This file is not a readable PDF.')
    const pages = await readPdfPages(await openPdf(bytes), signal)
    for (const [index, text] of pages.entries()) add(text, ' · page ' + (index + 1))
    if (!docs.length) throw Error('This PDF contains no selectable text. Paste the text or upload a text-based PDF.')
  } else if (format === 'docx' || format === 'pptx') {
    const { unzipSync } = await import('fflate')
    const { XMLParser, XMLValidator } = await import('fast-xml-parser')
    let total = 0
    const files = unzipSync(bytes, {
      filter: (entry) => {
        const supported = format === 'docx'
          ? entry.name === 'word/document.xml'
          : /^ppt\/slides\/slide\d+\.xml$/.test(entry.name)
        if (!supported) return false
        total += entry.originalSize
        if (total > 3_000_000) throw Error('The unpacked document text is too large.')
        return true
      },
    })
    const parts = Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    for (const [index, part] of parts.entries()) {
      signal.throwIfAborted()
      const xml = decoder.decode(files[part])
      if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true)
        throw Error('The file contains unreadable document text.')
      const tree = new XMLParser({
        preserveOrder: true,
        removeNSPrefix: true,
        parseTagValue: false,
        trimValues: false,
      }).parse(xml)
      let text = ''
      JSON.stringify(tree, (key, value) => {
        if (key === 'p') text += '\n'
        if (key === '#text') text += String(value)
        return value
      })
      add(text, format === 'pptx' ? ' · slide ' + (index + 1) : '')
    }
  } else if (format === 'eml') {
    if (!/^(from|subject|to):/im.test(new TextDecoder().decode(bytes)))
      throw Error('Choose an email saved as a valid EML file.')
    const { default: PostalMime } = await import('postal-mime')
    const message = await PostalMime.parse(bytes)
    let body = message.text
    if (!body && message.html && typeof document !== 'undefined') {
      const template = document.createElement('template')
      template.innerHTML = message.html.replace(/<br\s*\/?>|<\/(?:p|div|li|tr)>/gi, '\n')
      template.content.querySelectorAll('style,script,noscript,head,title').forEach(node => node.remove())
      body = template.content.textContent
    }
    body = body && normalizeEmailText(body)
    if (body) {
      const subject = message.subject?.replace(/[\r\n]+/g, ' ').trim().slice(0, 100)
      add(body, subject ? ' · ' + subject : '')
    }
  } else {
    throw Error('Choose a TXT, PDF, DOCX, PPTX or EML document.')
  }

  signal.throwIfAborted()
  if (!docs.length) throw Error('No readable text was found in this file.')
  const parsed = input.safeParse(docs)
  if (!parsed.success) throw Error('Use a smaller document with up to 50 sources and 50,000 characters.')
  return parsed.data
}
