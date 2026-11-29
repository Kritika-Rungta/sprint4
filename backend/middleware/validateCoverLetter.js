import { AppError } from './errorHandler.js';

const ALLOWED_TONES = ['Professional', 'Confident', 'Concise', 'Enthusiastic'];
const ALLOWED_EXPERIENCE_LEVELS = ['Student / Fresher', 'Entry Level', 'Experienced'];

function cleanText(value) {
  if (typeof value !== 'string') return '';
  // Strip ASCII control chars except tabs and newlines
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

function normalizeExperienceLevel(value) {
  const cleaned = cleanText(value);
  if (cleaned === 'Student/Fresher') return 'Student / Fresher';
  return cleaned;
}

function parseSkillsInput(rawSkills) {
  if (Array.isArray(rawSkills)) {
    const items = rawSkills
      .map((item) => cleanText(String(item || '')))
      .filter(Boolean);
    return [...new Set(items)].slice(0, 30);
  }

  if (typeof rawSkills === 'string') {
    const items = rawSkills
      .split(/[,\n]+/)
      .map((item) => cleanText(item))
      .filter(Boolean);
    return [...new Set(items)].slice(0, 30);
  }

  return null;
}

/**
 * Validates and normalizes POST /api/cover-letter/generate request bodies.
 */
export function validateCoverLetterPayload(req, _res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(new AppError('Request body must be a JSON object.', 400, 'INVALID_PAYLOAD'));
  }

  const name = cleanText(body.name);
  const email = cleanText(body.email || '');
  const jobTitle = cleanText(body.jobTitle);
  const company = cleanText(body.company);
  const skills = parseSkillsInput(body.skills);
  const jobDescription = cleanText(body.jobDescription);
  const tone = cleanText(body.tone);
  const experienceLevel = normalizeExperienceLevel(body.experienceLevel);
  const resumeText = body.resumeText === undefined ? '' : cleanText(body.resumeText);

  if (!name || name.length < 2 || name.length > 100) {
    return next(
      new AppError('Candidate name must be between 2 and 100 characters.', 400, 'VALIDATION_ERROR')
    );
  }

  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return next(new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR'));
  }

  if (!jobTitle || jobTitle.length < 2 || jobTitle.length > 120) {
    return next(
      new AppError('Job title must be between 2 and 120 characters.', 400, 'VALIDATION_ERROR')
    );
  }

  if (!company || company.length < 2 || company.length > 120) {
    return next(
      new AppError('Target company must be between 2 and 120 characters.', 400, 'VALIDATION_ERROR')
    );
  }

  if (!skills || skills.length === 0) {
    return next(new AppError('At least one skill is required.', 400, 'VALIDATION_ERROR'));
  }

  if (skills.join(', ').length > 600) {
    return next(new AppError('Skills list exceeds the maximum allowed length.', 400, 'VALIDATION_ERROR'));
  }

  if (!jobDescription || jobDescription.length < 20 || jobDescription.length > 6000) {
    return next(
      new AppError(
        'Job description must be between 20 and 6000 characters.',
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (!ALLOWED_TONES.includes(tone)) {
    return next(
      new AppError(
        `Tone must be one of: ${ALLOWED_TONES.join(', ')}.`,
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (!ALLOWED_EXPERIENCE_LEVELS.includes(experienceLevel)) {
    return next(
      new AppError(
        `Experience level must be one of: ${ALLOWED_EXPERIENCE_LEVELS.join(', ')}.`,
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (body.resumeText !== undefined && typeof body.resumeText !== 'string') {
    return next(new AppError('resumeText must be a string when provided.', 400, 'VALIDATION_ERROR'));
  }

  if (resumeText.length > 12000) {
    return next(
      new AppError('Resume text exceeds the 12,000 character limit.', 400, 'VALIDATION_ERROR')
    );
  }

  // Attach sanitized payload for downstream controller & AI service
  req.validatedInput = {
    name,
    email,
    jobTitle,
    company,
    skills,
    jobDescription,
    tone,
    experienceLevel,
    resumeText,
  };

  return next();
}
