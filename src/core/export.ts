import type { briefDocument } from './briefDocument'

export function downloadText(text: string, filename: string, mime = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([text], { type: mime }), filename)
}

function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

export async function clientPdf(data: ReturnType<typeof briefDocument>) {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setTitle(data.title + ' · ' + data.status)
  const canvas = document.createElement('canvas')
  canvas.width = 1240
  canvas.height = 1754
  const context = canvas.getContext('2d')
  if (!context) throw Error('PDF rendering is unavailable.')
  const ctx = context
  let y = 0
  async function addPage() {
    const image = await pdf.embedPng(canvas.toDataURL())
    pdf.addPage([620, 877]).drawImage(image, { x: 0, y: 0, width: 620, height: 877 })
  }
  function beginPage() {
    ctx.fillStyle = '#fffaf1'
    ctx.fillRect(0, 0, 1240, 1754)
    ctx.fillStyle = '#8d3b21'
    ctx.font = '22px monospace'
    ctx.fillText('BRIEFREADY    /    ' + data.version + '    /    ' + (pdf.getPageCount() + 1), 80, 76)
    y = 130
  }
  async function draw(text: string, heading = false) {
    const font = heading ? 'bold 33px Georgia' : '25px sans-serif'
    const fill = heading ? '#8a3419' : '#271c17'
    // Avoid starting a section heading at the foot of a page without its first line.
    if (heading && y > 1525) {
      await addPage()
      beginPage()
    }
    ctx.font = font
    let line = ''
    const lines: string[] = []
    for (const token of text.match(/\S+\s*|\s+/gu) ?? []) {
      if (line && ctx.measureText(line + token).width > 1060) {
        lines.push(line.trimEnd())
        line = ''
      }
      if (ctx.measureText(token).width <= 1060) {
        line += token
        continue
      }
      for (const char of token) {
        if (line && ctx.measureText(line + char).width > 1060) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    lines.push(line.trimEnd())
    for (const content of lines) {
      if (y > 1630) {
        await addPage()
        beginPage()
      }
      ctx.fillStyle = fill
      ctx.font = font
      ctx.fillText(content, 80, y)
      y += heading ? 45 : 37
    }
    if (heading) y += 12
  }
  beginPage()
  await draw(data.title, true)
  await draw(data.status + ' · ' + data.version + ' · ' + data.analysis)
  await draw(data.readiness)
  for (const section of data.sections) {
    y += 16
    await draw(section.heading, true)
    for (const row of section.rows) {
      for (const line of row.split('\n')) await draw(line)
      y += 10
    }
  }
  await addPage()
  return pdf.save()
}

export async function downloadClientPdf(data: ReturnType<typeof briefDocument>) {
  downloadBlob(
    new Blob([new Uint8Array(await clientPdf(data))], { type: 'application/pdf' }),
    'BriefReady-' + data.version + '.pdf',
  )
}
