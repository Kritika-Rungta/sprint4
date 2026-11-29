const VALID_TONES = ['Professional', 'Confident', 'Concise', 'Enthusiastic'];
const VALID_EXPERIENCE_LEVELS = ['Student / Fresher', 'Entry Level', 'Experienced'];

/**
 * Splits comma- or newline-separated skills into a clean, deduplicated array.
 */
export function parseSkills(rawSkills) {
  if (typeof rawSkills !== 'string') return [];

  const seen = new Set();
  const parsed = [];

  for (const item of rawSkills.split(/[,\n]+/)) {
    const cleaned = item.trim();
    const normalizedKey = cleaned.toLowerCase();
    if (cleaned && !seen.has(normalizedKey)) {
      seen.add(normalizedKey);
      parsed.push(cleaned);
    }
  }

  return parsed;
}

/**
 * Validates Phase 1B form data before generating a template cover letter.
 * Returns { valid: boolean, errors: Record<string, string> }.
 */
export function validateFormData(formData) {
  const errors = {};

  const candidateName = (formData.candidateName || '').trim();
  const email = (formData.email || '').trim();
  const jobTitle = (formData.jobTitle || '').trim();
  const targetCompany = (formData.targetCompany || '').trim();
  const skills = parseSkills(formData.skills || '');
  const jobDescription = (formData.jobDescription || '').trim();

  if (!candidateName) {
    errors.candidateName = 'Candidate name is required.';
  } else if (candidateName.length < 2) {
    errors.candidateName = 'Candidate name must be at least 2 characters.';
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address or leave this field blank.';
  }

  if (!jobTitle) {
    errors.jobTitle = 'Job title is required.';
  } else if (jobTitle.length < 2) {
    errors.jobTitle = 'Job title must be at least 2 characters.';
  }

  if (!targetCompany) {
    errors.targetCompany = 'Target company is required.';
  } else if (targetCompany.length < 2) {
    errors.targetCompany = 'Target company must be at least 2 characters.';
  }

  if (skills.length === 0) {
    errors.skills = 'Please enter at least one skill (e.g., JavaScript, HTML, CSS).';
  }

  if (!jobDescription) {
    errors.jobDescription = 'Please paste the job description.';
  } else if (jobDescription.length < 20) {
    errors.jobDescription = 'Please include a bit more job description detail (at least 20 characters).';
  }

  if (!VALID_TONES.includes(formData.tone)) {
    errors.tone = 'Please select a valid tone.';
  }

  if (!VALID_EXPERIENCE_LEVELS.includes(formData.experienceLevel)) {
    errors.experienceLevel = 'Please select a valid experience level.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function formatSkillList(skills) {
  if (skills.length === 1) return skills[0];
  if (skills.length === 2) return `${skills[0]} and ${skills[1]}`;
  return `${skills.slice(0, -1).join(', ')}, and ${skills[skills.length - 1]}`;
}

/**
 * Finds which user-supplied skills appear verbatim in the pasted job description.
 * We only reference matches that genuinely appear in both inputs.
 */
function findMatchingSkills(skills, jobDescription) {
  const lowerDescription = jobDescription.toLowerCase();
  return skills.filter((skill) => lowerDescription.includes(skill.toLowerCase()));
}

function getOpeningParagraph({ jobTitle, targetCompany, tone, experienceLevel, variationIndex }) {
  const levelContext = {
    'Student / Fresher': 'as a motivated candidate preparing to start my professional career',
    'Entry Level': 'as an early-career candidate ready to contribute with focus and reliability',
    Experienced: 'bringing practical experience aligned with the core demands of this position',
  }[experienceLevel];

  const openingsByTone = {
    Professional: [
      `I am writing to express my interest in the ${jobTitle} position at ${targetCompany}. Having reviewed your job description carefully, I would welcome the opportunity to contribute to your team ${levelContext}.`,
      `Please accept this letter as my application for the ${jobTitle} role at ${targetCompany}. The responsibilities outlined in your posting align well with the capabilities I am building and applying ${levelContext}.`,
      `I am pleased to submit my application for the ${jobTitle} opening at ${targetCompany}. Your role description highlights priorities that match my core strengths ${levelContext}.`,
    ],
    Confident: [
      `I am excited to apply for the ${jobTitle} role at ${targetCompany}. With a solid foundation in the core areas your posting emphasizes, I am ready to step in and deliver dependable work ${levelContext}.`,
      `The ${jobTitle} position at ${targetCompany} is a strong match for my technical focus and work ethic. I am confident in my ability to add meaningful value ${levelContext}.`,
      `I am applying for the ${jobTitle} opening at ${targetCompany} because my skillset maps directly to the needs outlined in your description, and I am prepared to contribute from the start ${levelContext}.`,
    ],
    Concise: [
      `I am applying for the ${jobTitle} position at ${targetCompany}. My core skills align directly with your job description, and I am ready to contribute ${levelContext}.`,
      `Please consider my application for the ${jobTitle} role at ${targetCompany}. I bring focused, relevant skills and a practical mindset ${levelContext}.`,
      `I would like to be considered for the ${jobTitle} opening at ${targetCompany}, where I can apply my core strengths effectively ${levelContext}.`,
    ],
    Enthusiastic: [
      `I was genuinely excited to come across the ${jobTitle} opportunity at ${targetCompany}. The chance to support your team's work resonates strongly with me, and I am eager to bring my energy and skillset ${levelContext}.`,
      `Applying for the ${jobTitle} role at ${targetCompany} is an exciting step for me. I would love the chance to learn, collaborate, and contribute thoughtfully ${levelContext}.`,
      `I am thrilled to submit my application for the ${jobTitle} position at ${targetCompany}. Your description stood out immediately as a role where I can contribute with curiosity and care ${levelContext}.`,
    ],
  };

  const options = openingsByTone[tone] || openingsByTone.Professional;
  return options[variationIndex % options.length];
}

function getSkillsParagraph({ skills, matchingSkills, jobTitle, targetCompany, tone, variationIndex }) {
  const highlightedSkills = formatSkillList(skills.slice(0, 8));
  const matchSentence =
    matchingSkills.length > 0
      ? ` Notably, your job description specifically emphasizes ${formatSkillList(
          matchingSkills.slice(0, 4)
        )}, which are central parts of my skillset.`
      : '';

  if (tone === 'Concise') {
    return `My core capabilities include ${highlightedSkills}.${matchSentence} I focus on understanding requirements clearly and executing work with consistency and attention to detail.`;
  }

  const bodies = [
    `For the ${jobTitle} role at ${targetCompany}, I bring practical capability in ${highlightedSkills}.${matchSentence} I approach tasks methodically—breaking down requirements, communicating clearly, and keeping quality consistent.`,
    `The key skills I would bring to ${targetCompany} include ${highlightedSkills}.${matchSentence} Across my work, I aim to turn clear goals into clean, dependable outcomes while staying receptive to feedback.`,
    `In preparing for a ${jobTitle} position, I have focused on strengthening my skills in ${highlightedSkills}.${matchSentence} I value clear communication, structured problem-solving, and steady execution.`,
  ];

  return bodies[variationIndex % bodies.length];
}

function getAlignmentParagraph({ jobTitle, targetCompany, tone, experienceLevel }) {
  if (tone === 'Concise') {
    return null;
  }

  const levelHabit = {
    'Student / Fresher':
      'As a student/fresher, I bring strong curiosity, fast learning habits, and a genuine eagerness to grow through real-world collaboration and mentorship.',
    'Entry Level':
      'At this stage in my career, I combine fresh technical foundations with dependable follow-through and a collaborative attitude toward team workflows.',
    Experienced:
      'I place a high priority on maintainability, thoughtful collaboration, and reliable delivery so teams can move forward with confidence.',
  }[experienceLevel];

  return `What draws me to ${targetCompany} is the chance to apply these strengths in a focused ${jobTitle} environment. ${levelHabit}`;
}

function getClosingParagraph({ jobTitle, targetCompany, tone, variationIndex }) {
  const closingsByTone = {
    Professional: [
      `Thank you for your time and consideration. I would welcome the opportunity to discuss how my skills align with ${targetCompany}'s goals for the ${jobTitle} role.`,
      `I appreciate your consideration of my application and look forward to the possibility of speaking further about contributing as a ${jobTitle} at ${targetCompany}.`,
    ],
    Confident: [
      `Thank you for reviewing my application. I welcome a conversation about how I can support ${targetCompany} in the ${jobTitle} position.`,
      `I appreciate your time and look forward to discussing the practical ways I can contribute to ${targetCompany} as your next ${jobTitle}.`,
    ],
    Concise: [
      `Thank you for your time. I welcome the chance to discuss contributing to ${targetCompany} as a ${jobTitle}.`,
      `I appreciate your consideration and look forward to connecting regarding the ${jobTitle} role at ${targetCompany}.`,
    ],
    Enthusiastic: [
      `Thank you very much for considering my application! I would be delighted to speak with you about bringing my dedication and skills to ${targetCompany} as a ${jobTitle}.`,
      `I truly appreciate your time and consideration, and I hope to connect soon about contributing to the ${jobTitle} team at ${targetCompany}.`,
    ],
  };

  const options = closingsByTone[tone] || closingsByTone.Professional;
  return options[variationIndex % options.length];
}

/**
 * Generates a truthful template cover letter strictly from user-supplied formData.
 * Accepts an optional variationIndex so Regenerate provides fresh phrasing without inventing facts.
 */
export function generateTemplateCoverLetter(formData, variationIndex = 0) {
  const candidateName = formData.candidateName.trim();
  const email = (formData.email || '').trim();
  const jobTitle = formData.jobTitle.trim();
  const targetCompany = formData.targetCompany.trim();
  const skills = parseSkills(formData.skills);
  const jobDescription = formData.jobDescription.trim();
  const tone = formData.tone || 'Professional';
  const experienceLevel = formData.experienceLevel || 'Student / Fresher';

  const matchingSkills = findMatchingSkills(skills, jobDescription);
  const formattedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const headerLines = [candidateName];
  if (email) headerLines.push(email);
  headerLines.push(formattedDate);

  const paragraphs = [
    headerLines.join('\n'),
    '',
    'Dear Hiring Manager,',
    '',
    getOpeningParagraph({ jobTitle, targetCompany, tone, experienceLevel, variationIndex }),
    '',
    getSkillsParagraph({ skills, matchingSkills, jobTitle, targetCompany, tone, variationIndex }),
  ];

  const alignment = getAlignmentParagraph({ jobTitle, targetCompany, tone, experienceLevel });
  if (alignment) {
    paragraphs.push('', alignment);
  }

  paragraphs.push(
    '',
    getClosingParagraph({ jobTitle, targetCompany, tone, variationIndex }),
    '',
    'Sincerely,',
    candidateName
  );

  return paragraphs.join('\n');
}
