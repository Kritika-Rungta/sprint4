import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  generateCoverLetterController,
  parseResumeController,
} from '../controllers/coverLetterController.js';
import { uploadResumeMiddleware } from '../middleware/uploadResume.js';
import { validateCoverLetterPayload } from '../middleware/validateCoverLetter.js';

const router = express.Router();

// Protect AI endpoint against accidental bursts or abuse
const aiGenerateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error:
        'Too many AI generation requests from this IP. Please wait a few minutes or switch to Template Mode.',
      code: 'RATE_LIMITED',
    });
  },
});

const resumeParseLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: 'Too many resume uploads from this IP. Please wait a few minutes and try again.',
      code: 'RATE_LIMITED',
    });
  },
});

router.post('/generate', aiGenerateLimiter, validateCoverLetterPayload, generateCoverLetterController);
router.post('/parse-resume', resumeParseLimiter, uploadResumeMiddleware, parseResumeController);

export default router;
