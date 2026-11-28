/**
 * Resume text extraction through ApyHub's PDF to Text API.
 * Docs: https://apyhub.com/apyhub/service/extract-text-from-pdf
 *
 * Only the text layer a PDF already carries is read. Scanned pages have no
 * text layer, so they come back empty and need OCR before they reach us.
 */

export const APYHUB_PDF_URL = 'https://api.eu.apyhub.com/apyhub/extract-text-from-pdf/file'

/** ApyHub accepts 100 MB. */
export const MAX_PDF_BYTES = 100 * 1024 * 1024

/** Matches the draft pipeline and the in-browser extractor. */
export const MAX_PDF_TEXT_CHARS = 400000

export type PdfExtraction = {
  text: string
  characters: number
  truncated: boolean
  source: 'apyhub'
}

export type PdfExtractionReason = 'invalid' | 'too_large' | 'not_pdf' | 'scanned' | 'upstream' | 'config'

/** Only statuses this module produces, so Hono accepts them as response codes. */
export type PdfErrorStatus = 400 | 413 | 415 | 422 | 429 | 502 | 503

export class PdfExtractionError extends Error {
  status: PdfErrorStatus
  reason: PdfExtractionReason

  constructor(message: string, status: PdfErrorStatus, reason: PdfExtractionReason) {
    super(message)
    this.name = 'PdfExtractionError'
    this.status = status
    this.reason = reason
  }
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] // "%PDF-"

function isUploadFile(value: unknown): value is File {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as File).arrayBuffer === 'function' &&
    typeof (value as File).size === 'number' &&
    typeof (value as File).name === 'string'
  )
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC.length) return false
  return PDF_MAGIC.every((byte, index) => bytes[index] === byte)
}

function megabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1)
}

/**
 * Validate an upload before it is sent upstream: size, PDF type and the
 * `%PDF-` header. Keeps junk and renamed files away from ApyHub.
 */
export async function assertPdfUpload(file: File): Promise<File> {
  if (file.size === 0) {
    throw new PdfExtractionError('That PDF is empty. Upload the resume again.', 400, 'invalid')
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfExtractionError(
      `That PDF is ${megabytes(file.size)} MB. Upload a PDF under ${megabytes(MAX_PDF_BYTES)} MB.`,
      413,
      'too_large',
    )
  }

  const namedPdf = file.name.toLowerCase().endsWith('.pdf')
  const typedPdf = file.type === '' || file.type === 'application/pdf' || file.type === 'application/x-pdf'
  const head = new Uint8Array(await file.slice(0, PDF_MAGIC.length).arrayBuffer())
  if (!hasPdfHeader(head) || (!namedPdf && !typedPdf)) {
    throw new PdfExtractionError('That file is not a PDF. Upload the resume as a .pdf file.', 415, 'not_pdf')
  }

  return file
}

/** Read the documented `file` part out of the upload form, then validate it. */
export async function readPdfUpload(form: FormData): Promise<File> {
  const file = form.get('file')
  if (!isUploadFile(file)) {
    throw new PdfExtractionError('Attach the resume as a PDF in a field named “file”.', 400, 'invalid')
  }
  return assertPdfUpload(file)
}

/**
 * Extracted text is untrusted input: drop control characters and stray
 * zero-width marks before it is stored, sent to a model or rendered.
 */
export function sanitizePdfText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function readDataField(response: Response): Promise<string | null> {
  const text = await response.text()
  if (!text) return null

  try {
    const parsed = JSON.parse(text) as { data?: unknown }
    // The documented success shape is `{ data: string }`; anything else means
    // there is no usable text to hand on.
    return typeof parsed.data === 'string' ? parsed.data : null
  } catch {
    return null
  }
}

/**
 * POST the PDF to ApyHub's `/extract-text-from-pdf/file` endpoint using the
 * documented multipart `file` field, and return the JSON `data` text.
 */
export async function extractPdfText(
  file: File,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<PdfExtraction> {
  await assertPdfUpload(file)

  if (!token) {
    throw new PdfExtractionError(
      'Resume PDF import is not configured. Add an APY_TOKEN secret so ApyHub can read the PDF.',
      503,
      'config',
    )
  }

  const form = new FormData()
  form.append('file', file, file.name || 'resume.pdf')

  let response: Response
  try {
    response = await fetcher(APYHUB_PDF_URL, {
      method: 'POST',
      headers: { 'apy-token': token, accept: 'application/json' },
      body: form,
      signal: AbortSignal.timeout(45000),
    })
  } catch {
    throw new PdfExtractionError(
      'ApyHub could not be reached to read that PDF. Try again in a moment.',
      502,
      'upstream',
    )
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new PdfExtractionError(
        'ApyHub rejected the configured APY_TOKEN. Check the token and that this service is enabled for it.',
        502,
        'config',
      )
    }
    if (response.status === 429) {
      throw new PdfExtractionError('ApyHub is rate limiting resume uploads. Try again in a minute.', 429, 'upstream')
    }
    throw new PdfExtractionError('ApyHub could not read that PDF. Try a different export, or try again.', 502, 'upstream')
  }

  const raw = await readDataField(response)
  if (raw === null) {
    throw new PdfExtractionError('ApyHub returned an unreadable answer for that PDF. Try again.', 502, 'upstream')
  }

  const text = sanitizePdfText(raw)
  if (!text) {
    throw new PdfExtractionError(
      'That PDF has no selectable text — it looks scanned. This reader only reads text layers, so scanned resumes need OCR first, or upload a text-based PDF exported from Word, Docs or Pages.',
      422,
      'scanned',
    )
  }

  return {
    text: text.slice(0, MAX_PDF_TEXT_CHARS),
    characters: text.length,
    truncated: text.length > MAX_PDF_TEXT_CHARS,
    source: 'apyhub',
  }
}
