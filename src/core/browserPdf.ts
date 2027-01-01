export async function openBrowserPdf(data: Uint8Array) {
  // PDF.js registers its message handler when the inlined worker module loads.
  // This keeps the standalone HTML independent of a worker URL or local server.
  await import('pdfjs-dist/build/pdf.worker.mjs')
  const { getDocument } = await import('pdfjs-dist')
  return getDocument({
    data,
    stopAtErrors: true,
    disableWorkerRendering: true,
    useSystemFonts: false,
    useWasm: false,
  })
}
