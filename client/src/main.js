import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  Feather,
  FileCheck2,
  FileText,
  FileUp,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
  createIcons,
} from 'lucide';
import './styles.css';
import { generateCoverLetterWithAI, parseResumePdf } from './api.js';
import { generateTemplateCoverLetter, validateFormData } from './templateEngine.js';
import { copyToClipboard, countWords, downloadAsTxt } from './exportUtils.js';

const APP_ICONS = {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  Feather,
  FileCheck2,
  FileText,
  FileUp,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
};

createIcons({ icons: APP_ICONS });

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB limit
const SIMULATED_TEMPLATE_DELAY_MS = 600;

// In-memory application state only (resume data is never persisted to localStorage/sessionStorage)
const appState = {
  formData: null,
  generatedLetter: '',
  isGenerating: false,
  selectedMode: 'Template', // 'Template' | 'AI'
  generationMode: 'Template',
  selectedResumeFile: null,
  extractedResumeText: '',
  resumeStatus: 'idle', // 'idle' | 'extracting' | 'ready' | 'error'
  errors: {},
  variationIndex: 0,
};

// DOM references
const form = document.getElementById('coverLetterForm');
const generateBtn = document.getElementById('generateBtn');
const resetBtn = document.getElementById('resetBtn');
const modeRadios = form.querySelectorAll('input[name="generationMode"]');

const uploadZone = document.getElementById('uploadZone');
const resumeInput = document.getElementById('resumeFile');
const uploadPrompt = document.getElementById('uploadPrompt');
const uploadSelected = document.getElementById('uploadSelected');
const resumeStatusIcon = document.getElementById('resumeStatusIcon');
const selectedFileName = document.getElementById('selectedFileName');
const selectedFileSize = document.getElementById('selectedFileSize');
const previewResumeBtn = document.getElementById('previewResumeBtn');
const replaceResumeBtn = document.getElementById('replaceResumeBtn');
const removeResumeBtn = document.getElementById('removeResumeBtn');
const resumePreviewBox = document.getElementById('resumePreviewBox');
const resumePreviewText = document.getElementById('resumePreviewText');

const topModeIndicator = document.getElementById('topModeIndicator');
const outputModeBadge = document.getElementById('outputModeBadge');
const wordCountEl = document.getElementById('wordCount');
const regenerateBtn = document.getElementById('regenerateBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');

const feedbackBanner = document.getElementById('feedbackBanner');
const feedbackText = document.getElementById('feedbackText');
const feedbackActions = document.getElementById('feedbackActions');
const retryAiBtn = document.getElementById('retryAiBtn');
const switchTemplateBtn = document.getElementById('switchTemplateBtn');

const emptyState = document.getElementById('emptyState');
const editorWrapper = document.getElementById('editorWrapper');
const outputTextarea = document.getElementById('coverLetterOutput');

let feedbackTimerId = null;
let activeUploadToken = 0;

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function collectFormData() {
  return {
    candidateName: document.getElementById('candidateName').value.trim(),
    email: document.getElementById('email').value.trim(),
    jobTitle: document.getElementById('jobTitle').value.trim(),
    targetCompany: document.getElementById('targetCompany').value.trim(),
    experienceLevel: document.getElementById('experienceLevel').value,
    tone: document.getElementById('tone').value,
    skills: document.getElementById('skills').value.trim(),
    jobDescription: document.getElementById('jobDescription').value.trim(),
    resumeFileName: appState.selectedResumeFile ? appState.selectedResumeFile.name : null,
  };
}

function setFieldError(fieldId, message) {
  const errorEl = document.getElementById(`error-${fieldId}`);
  const inputEl = document.getElementById(fieldId);

  if (errorEl) {
    errorEl.textContent = message ? `Error: ${message}` : '';
  }
  if (inputEl) {
    inputEl.classList.toggle('is-invalid', Boolean(message));
    inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
  }
}

function clearAllErrors() {
  appState.errors = {};
  for (const el of form.querySelectorAll('.field-error')) {
    el.textContent = '';
  }
  for (const input of form.querySelectorAll('.is-invalid')) {
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  }
}

function showFeedback(type, message, { showAiRecovery = false } = {}) {
  if (feedbackTimerId) clearTimeout(feedbackTimerId);

  feedbackBanner.hidden = false;
  feedbackBanner.className = `feedback-banner is-${type}`;
  feedbackText.textContent = message;
  feedbackActions.hidden = !showAiRecovery;

  const iconName =
    type === 'error' ? 'alert-circle' : type === 'success' ? 'check-circle-2' : 'info';
  const iconEl = document.getElementById('feedbackIcon');
  if (iconEl) {
    iconEl.setAttribute('data-lucide', iconName);
    createIcons({ icons: APP_ICONS });
  }

  if (!showAiRecovery) {
    feedbackTimerId = setTimeout(() => {
      feedbackBanner.hidden = true;
    }, 5500);
  }
}

function hideFeedback() {
  if (feedbackTimerId) clearTimeout(feedbackTimerId);
  feedbackBanner.hidden = true;
  feedbackActions.hidden = true;
}

function updateTopModeIndicator(mode) {
  const label = mode === 'AI' ? 'AI Mode · Gemini' : 'Template Mode';
  topModeIndicator.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>${label}</span>`;
}

function updateWordCount() {
  const words = countWords(appState.generatedLetter);
  wordCountEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
}

function syncOutputActions() {
  const hasContent = appState.generatedLetter.trim().length > 0;
  regenerateBtn.disabled = !hasContent || appState.isGenerating;
  copyBtn.disabled = !hasContent || appState.isGenerating;
  downloadBtn.disabled = !hasContent || appState.isGenerating;
}

function setGeneratingState(isGenerating, mode) {
  appState.isGenerating = isGenerating;
  generateBtn.disabled = isGenerating;
  syncOutputActions();

  if (isGenerating) {
    const label =
      mode === 'AI' ? 'Generating your personalized letter...' : 'Preparing Template...';
    generateBtn.innerHTML = `<i data-lucide="loader-2" class="spin" aria-hidden="true"></i><span>${label}</span>`;
  } else {
    generateBtn.innerHTML =
      '<i data-lucide="sparkles" aria-hidden="true"></i><span>Generate Cover Letter</span>';
  }
  createIcons({ icons: APP_ICONS });
}

function renderGeneratedLetter(letterText, mode, isRegeneration, usedResumeContext) {
  appState.generatedLetter = letterText;
  appState.generationMode = mode;

  emptyState.hidden = true;
  editorWrapper.hidden = false;
  outputTextarea.disabled = false;
  outputTextarea.value = letterText;

  outputModeBadge.textContent = mode === 'AI' ? 'AI Mode' : 'Template Mode';
  updateTopModeIndicator(mode);
  updateWordCount();
  syncOutputActions();

  if (mode === 'AI') {
    const resumeNote = usedResumeContext ? ' (personalized with your resume)' : '';
    showFeedback(
      'success',
      isRegeneration
        ? `Regenerated personalized cover letter using Gemini AI${resumeNote}.`
        : `Cover letter generated using Gemini AI${resumeNote}.`
    );
  } else {
    const templateResumeNote = appState.selectedResumeFile
      ? ' Note: uploaded resume text is used in AI Mode only.'
      : '';
    showFeedback(
      'success',
      (isRegeneration
        ? 'Regenerated cover letter using Template Mode.'
        : 'Cover letter generated in Template Mode.') + templateResumeNote
    );
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runGeneration({ mode, isRegeneration = false } = {}) {
  if (appState.isGenerating) return;

  const activeMode = mode || appState.selectedMode;
  if (activeMode === 'AI' && appState.resumeStatus === 'extracting') {
    showFeedback('info', 'Please wait for resume text extraction to finish first.');
    return;
  }

  clearAllErrors();
  hideFeedback();

  const formData = collectFormData();
  const validation = validateFormData(formData);

  if (!validation.valid) {
    appState.errors = validation.errors;
    for (const [fieldId, message] of Object.entries(validation.errors)) {
      setFieldError(fieldId, message);
    }
    showFeedback('error', 'Please fix the highlighted fields before generating.');
    const firstInvalidId = Object.keys(validation.errors)[0];
    const firstInvalidEl = document.getElementById(firstInvalidId);
    if (firstInvalidEl) firstInvalidEl.focus();
    return;
  }

  appState.formData = formData;
  setGeneratingState(true, activeMode);

  try {
    if (activeMode === 'AI') {
      const hasResumeContext =
        appState.resumeStatus === 'ready' && Boolean(appState.extractedResumeText);
      const result = await generateCoverLetterWithAI({
        name: formData.candidateName,
        email: formData.email,
        jobTitle: formData.jobTitle,
        company: formData.targetCompany,
        skills: formData.skills,
        jobDescription: formData.jobDescription,
        tone: formData.tone,
        experienceLevel: formData.experienceLevel,
        resumeText: hasResumeContext ? appState.extractedResumeText : undefined,
      });

      renderGeneratedLetter(
        result.coverLetter,
        'AI',
        isRegeneration,
        Boolean(result.metadata?.usedResumeContext)
      );
    } else {
      appState.variationIndex = isRegeneration ? appState.variationIndex + 1 : 0;
      await delay(SIMULATED_TEMPLATE_DELAY_MS);
      const letter = generateTemplateCoverLetter(formData, appState.variationIndex);
      renderGeneratedLetter(letter, 'Template', isRegeneration, false);
    }
  } catch (error) {
    if (activeMode === 'AI') {
      showFeedback('error', error.message || 'AI generation failed.', {
        showAiRecovery: true,
      });
    } else {
      showFeedback('error', 'Something went wrong while building the template draft.');
    }
  } finally {
    setGeneratingState(false, activeMode);
  }
}

function setResumeIcon(iconName, spin = false) {
  resumeStatusIcon.innerHTML = `<i data-lucide="${iconName}" class="${spin ? 'spin' : ''}" aria-hidden="true"></i>`;
  createIcons({ icons: APP_ICONS });
}

function hideResumePreview() {
  resumePreviewBox.hidden = true;
  resumePreviewText.textContent = '';
  previewResumeBtn.hidden = true;
  previewResumeBtn.textContent = 'Preview';
  previewResumeBtn.setAttribute('aria-expanded', 'false');
}

function clearResumeSelection() {
  activeUploadToken += 1; // Cancel any in-flight extraction UI update
  appState.selectedResumeFile = null;
  appState.extractedResumeText = '';
  appState.resumeStatus = 'idle';
  resumeInput.value = '';
  uploadPrompt.hidden = false;
  uploadSelected.hidden = true;
  uploadZone.classList.remove('has-file');
  hideResumePreview();
  setFieldError('resumeFile', '');
}

async function handleResumeSelection(file) {
  setFieldError('resumeFile', '');
  if (!file) return;

  const isPdfType =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdfType) {
    resumeInput.value = '';
    setFieldError('resumeFile', 'Only PDF files (.pdf) are accepted.');
    return;
  }

  if (file.size > MAX_RESUME_BYTES) {
    resumeInput.value = '';
    setFieldError('resumeFile', 'File size exceeds the 5 MB limit.');
    return;
  }

  const uploadToken = ++activeUploadToken;
  appState.selectedResumeFile = file;
  appState.extractedResumeText = '';
  appState.resumeStatus = 'extracting';

  selectedFileName.textContent = file.name;
  selectedFileSize.textContent = `${formatFileSize(file.size)} · Extracting text from PDF...`;
  uploadPrompt.hidden = true;
  uploadSelected.hidden = false;
  uploadZone.classList.add('has-file');
  hideResumePreview();
  setResumeIcon('loader-2', true);

  try {
    const result = await parseResumePdf(file);
    // Ignore stale response if user removed or replaced the file mid-request
    if (uploadToken !== activeUploadToken) return;

    appState.extractedResumeText = result.resumeText;
    appState.resumeStatus = 'ready';

    const truncatedNote = result.metadata?.truncated ? ' (trimmed to fit prompt)' : '';
    selectedFileSize.textContent = `${formatFileSize(file.size)} · Ready for AI personalization${truncatedNote}`;
    setResumeIcon('file-check-2', false);

    // Preview stays hidden by default; user can expand it intentionally
    resumePreviewText.textContent = result.resumeText;
    previewResumeBtn.hidden = false;
  } catch (error) {
    if (uploadToken !== activeUploadToken) return;

    appState.extractedResumeText = '';
    appState.resumeStatus = 'error';
    selectedFileSize.textContent = `${formatFileSize(file.size)} · Extraction failed (Template Mode still works)`;
    setResumeIcon('alert-circle', false);
    setFieldError('resumeFile', error.message || 'Could not extract text from this PDF.');
  }
}

// Mode radio toggle
for (const radio of modeRadios) {
  radio.addEventListener('change', () => {
    if (radio.checked) {
      appState.selectedMode = radio.value;
      updateTopModeIndicator(appState.selectedMode);
    }
  });
}

// Form submission
form.addEventListener('submit', (event) => {
  event.preventDefault();
  runGeneration({ mode: appState.selectedMode, isRegeneration: false });
});

// Clear field error on edit
form.addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  if (target.classList.contains('is-invalid')) {
    setFieldError(target.id, '');
  }
});

// Live word count while editing output
outputTextarea.addEventListener('input', () => {
  appState.generatedLetter = outputTextarea.value;
  updateWordCount();
  syncOutputActions();
});

// Regenerate uses active selectedMode
regenerateBtn.addEventListener('click', () => {
  runGeneration({ mode: appState.selectedMode, isRegeneration: true });
});

retryAiBtn.addEventListener('click', () => {
  runGeneration({ mode: 'AI', isRegeneration: Boolean(appState.generatedLetter) });
});

switchTemplateBtn.addEventListener('click', () => {
  appState.selectedMode = 'Template';
  const templateRadio = form.querySelector('input[name="generationMode"][value="Template"]');
  if (templateRadio) templateRadio.checked = true;
  updateTopModeIndicator('Template');
  runGeneration({ mode: 'Template', isRegeneration: false });
});

copyBtn.addEventListener('click', async () => {
  const text = appState.generatedLetter.trim();
  if (!text) {
    showFeedback('error', 'No cover letter text available to copy.');
    return;
  }

  try {
    await copyToClipboard(text);
    showFeedback('success', 'Copied to clipboard.');
  } catch (error) {
    showFeedback('error', error.message || 'Could not copy to clipboard.');
  }
});

downloadBtn.addEventListener('click', () => {
  const text = appState.generatedLetter.trim();
  if (!text) {
    showFeedback('error', 'No cover letter text available to download.');
    return;
  }

  try {
    const jobTitle = appState.formData?.jobTitle || document.getElementById('jobTitle').value.trim();
    const targetCompany =
      appState.formData?.targetCompany || document.getElementById('targetCompany').value.trim();
    downloadAsTxt(text, jobTitle, targetCompany);
    showFeedback('success', 'Downloaded cover letter as .txt.');
  } catch (error) {
    showFeedback('error', 'Unable to download the file. Please try again.');
  }
});

// Resume upload zone interactions (supports drag-and-drop replace as well)
uploadZone.addEventListener('click', (event) => {
  if (event.target.closest('.file-actions') || appState.selectedResumeFile) return;
  resumeInput.click();
});

uploadZone.addEventListener('keydown', (event) => {
  if (appState.selectedResumeFile) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    resumeInput.click();
  }
});

uploadZone.addEventListener('dragover', (event) => {
  event.preventDefault();
  uploadZone.classList.add('is-dragover');
});

uploadZone.addEventListener('dragleave', () => {
  uploadZone.classList.remove('is-dragover');
});

uploadZone.addEventListener('drop', (event) => {
  event.preventDefault();
  uploadZone.classList.remove('is-dragover');
  const file = event.dataTransfer?.files?.[0];
  if (file) handleResumeSelection(file);
});

resumeInput.addEventListener('change', () => {
  const file = resumeInput.files?.[0];
  if (file) handleResumeSelection(file);
});

replaceResumeBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  resumeInput.value = '';
  resumeInput.click();
});

previewResumeBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  const isExpanded = !resumePreviewBox.hidden;
  resumePreviewBox.hidden = isExpanded;
  previewResumeBtn.textContent = isExpanded ? 'Preview' : 'Hide preview';
  previewResumeBtn.setAttribute('aria-expanded', String(!isExpanded));
});

removeResumeBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  clearResumeSelection();
  uploadZone.focus();
});

resetBtn.addEventListener('click', () => {
  if (appState.isGenerating) return;

  if (appState.generatedLetter.trim()) {
    const confirmed = window.confirm('Clear the form and discard your current cover letter draft?');
    if (!confirmed) return;
  }

  form.reset();
  appState.selectedMode = 'Template';
  appState.generationMode = 'Template';
  clearAllErrors();
  clearResumeSelection();
  hideFeedback();

  appState.formData = null;
  appState.generatedLetter = '';
  appState.variationIndex = 0;

  outputTextarea.value = '';
  outputTextarea.disabled = true;
  editorWrapper.hidden = true;
  emptyState.hidden = false;
  outputModeBadge.textContent = 'Template';
  updateTopModeIndicator('Template');

  updateWordCount();
  syncOutputActions();
});
