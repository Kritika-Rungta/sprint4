/**
 * Counts non-empty words in a cover letter string.
 */
export function countWords(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Builds a safe filename containing the target role (strips unsafe characters).
 */
export function buildSafeTxtFilename(jobTitle, targetCompany) {
  const raw = [jobTitle, targetCompany, 'cover-letter']
    .filter(Boolean)
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return `${raw || 'cover-letter'}.txt`;
}

/**
 * Copies text using navigator.clipboard.writeText and throws clear errors on failure.
 */
export async function copyToClipboard(text) {
  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
    throw new Error('Clipboard API is unavailable in this browser context.');
  }
  await navigator.clipboard.writeText(text);
}

/**
 * Downloads the cover letter as a plain UTF-8 .txt file using Blob.
 */
export function downloadAsTxt(text, jobTitle, targetCompany) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = buildSafeTxtFilename(jobTitle, targetCompany);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}
