import { generateCoverLetterWithGemini } from '../services/geminiService.js';
import { extractTextFromPdfBuffer } from '../services/pdfService.js';

/**
 * Handles POST /api/cover-letter/generate
 */
export async function generateCoverLetterController(req, res, next) {
  try {
    const { coverLetter, model } = await generateCoverLetterWithGemini(req.validatedInput);

    return res.status(200).json({
      success: true,
      coverLetter,
      generationMode: 'AI',
      metadata: {
        model,
        usedResumeContext: Boolean(req.validatedInput.resumeText),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Handles POST /api/cover-letter/parse-resume
 * Extracts text from an in-memory PDF buffer and releases buffer immediately.
 */
export async function parseResumeController(req, res, next) {
  try {
    const result = await extractTextFromPdfBuffer(req.file.buffer);
    // Help GC release the raw PDF buffer promptly
    req.file.buffer = null;

    return res.status(200).json({
      success: true,
      resumeText: result.resumeText,
      metadata: {
        characterCount: result.characterCount,
        truncated: result.truncated,
      },
    });
  } catch (error) {
    if (req.file) req.file.buffer = null;
    return next(error);
  }
}
