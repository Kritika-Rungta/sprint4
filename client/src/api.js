const API_BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL || 'https://sprint4-p3ht.onrender.com'
).replace(/\/+$/, '');
const AI_TIMEOUT_MS = 35000;
const PDF_TIMEOUT_MS = 25000;

/**
 * Safely parses JSON from a fetch Response without crashing on non-JSON error pages.
 */
async function parseJsonSafely(response) {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Calls the Express backend to generate a cover letter using Gemini.
 * Never sends or accesses any API key in browser code.
 */
export async function generateCoverLetterWithAI(payload) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/cover-letter/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      if (response.status >= 500 && !data?.error) {
        throw new Error(
          'Cannot reach the backend server. Make sure the Express backend is running on port 5000.'
        );
      }
      throw new Error(data?.error || `Request failed with status ${response.status}.`);
    }

    if (!data?.success || typeof data?.coverLetter !== 'string' || !data.coverLetter.trim()) {
      throw new Error('Server returned an empty or invalid cover letter response.');
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('AI generation timed out. Please retry or switch to Template Mode.');
    }
    if (error instanceof TypeError) {
      throw new Error(
        'Network error: could not connect to the backend server. Ensure the Express server is running.'
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Uploads a validated PDF file in memory to extract readable resume text.
 * Does not persist the resume on the server.
 */
export async function parseResumePdf(file) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PDF_TIMEOUT_MS);

  const formData = new FormData();
  formData.append('resume', file);

  try {
    const response = await fetch(`${API_BASE_URL}/api/cover-letter/parse-resume`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    const data = await parseJsonSafely(response);

    if (!response.ok) {
      if (response.status >= 500 && !data?.error) {
        throw new Error(
          'Backend is offline—could not parse PDF. You can still use Template Mode offline.'
        );
      }
      throw new Error(data?.error || `PDF upload failed with status ${response.status}.`);
    }

    if (!data?.success || typeof data?.resumeText !== 'string') {
      throw new Error('Unexpected response while extracting resume text.');
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('PDF extraction timed out. Please try a smaller or simpler PDF.');
    }
    if (error instanceof TypeError) {
      throw new Error(
        'Cannot reach backend to extract resume text. Start the backend or continue with Template Mode.'
      );
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
