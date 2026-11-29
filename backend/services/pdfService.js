import { extractText, getDocumentProxy } from 'unpdf';
import { AppError } from '../middleware/errorHandler.js';

const MAX_RESUME_CHARS = 8000;
const MIN_READABLE_CHARS = 20;

/**
 * Checks for the standard "%PDF-" magic bytes at the start of the buffer.
 */
function hasPdfSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Normalizes extracted PDF text while preserving useful paragraph line breaks.
 */
function cleanExtractedText(rawText) {
  return String(rawText || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts and normalizes text from an in-memory PDF buffer using unpdf.
 * Never logs resume contents or writes to disk.
 */
export async function extractTextFromPdfBuffer(buffer) {
  if (!hasPdfSignature(buffer)) {
    throw new AppError(
      'The uploaded file does not appear to be a valid PDF document.',
      400,
      'INVALID_PDF_SIGNATURE'
    );
  }

  let pdfProxy = null;

  try {
    const uint8Array = new Uint8Array(buffer);
    pdfProxy = await getDocumentProxy(uint8Array);

    const { text } = await extractText(pdfProxy, { mergePages: true });
    const cleaned = cleanExtractedText(text);

    if (cleaned.length < MIN_READABLE_CHARS) {
      throw new AppError(
        'No selectable text could be extracted from this PDF. Scanned image PDFs are not supported—please upload a text-based PDF or enter your skills directly.',
        422,
        'EMPTY_RESUME_TEXT'
      );
    }

    const truncated = cleaned.length > MAX_RESUME_CHARS;
    const resumeText = truncated ? cleaned.slice(0, MAX_RESUME_CHARS).trimEnd() : cleaned;

    return {
      resumeText,
      characterCount: resumeText.length,
      truncated,
    };
  } catch (error) {
    if (error instanceof AppError) throw error;

    // Log only safe error metadata—never log file names or extracted text
    console.error(`[PdfService] Failed to parse PDF (${error?.name || 'Error'})`);
    throw new AppError(
      'Could not read this PDF file. Please ensure it is not corrupted or password-protected.',
      422,
      'CORRUPTED_PDF'
    );
  } finally {
    if (pdfProxy && typeof pdfProxy.destroy === 'function') {
      try {
        await pdfProxy.destroy();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
