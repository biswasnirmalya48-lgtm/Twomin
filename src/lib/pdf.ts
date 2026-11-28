import * as pdfjs from 'pdfjs-dist'
import { api } from './api'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

/** Extract plain text from a PDF entirely in the browser; only the text is sent to the server. */
export async function extractPdfText(file: File, maxPages = Number.POSITIVE_INFINITY): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer())
  const loadingTask = pdfjs.getDocument({ data })
  const doc = await loadingTask.promise

  const pages = Math.min(doc.numPages, maxPages)
  const chunks: string[] = []

  for (let index = 1; index <= pages; index += 1) {
    const page = await doc.getPage(index)
    const content = await page.getTextContent()
    const line = content.items
      .map((item) => ('str' in item ? item.str : ' '))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (line) chunks.push(line)
  }

  loadingTask.destroy()
  return chunks.join('\n\n')
}

export type ServerPdfText = {
  text: string
  characters: number
  truncated: boolean
  source: 'apyhub'
}

/**
 * Ask the server to read a resume PDF with ApyHub. This keeps the PDF off the
 * client-only path for formats the browser reader struggles with, and is the
 * path resume uploads should use when the deployment has an APY_TOKEN.
 */
export async function extractPdfTextOnServer(file: File): Promise<ServerPdfText> {
  const form = new FormData()
  form.append('file', file, file.name || 'resume.pdf')
  return api.postForm<ServerPdfText>('/api/import/resume-pdf', form)
}
