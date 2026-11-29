# Development Prompts & Engineering Log

This file documents key prompts, design decisions, and notes while building **Letterly — AI Cover Letter Studio**.

---

## Planning & Architecture

- **Purpose:** Inspect the empty `sprint4` workspace and plan a 3-phase full-stack architecture using Vanilla ES6+ JS + Vite (`client/`) and Node.js + Express (`backend/`).
- **Decisions:**
  - Use the official `@google/genai` SDK (`gemini-2.5-flash`) instead of legacy `@google/generative-ai`.
  - Keep all secrets strictly on the backend (`backend/.env`) and never expose keys via `VITE_` variables.

---

## Phase 1A — Frontend UI Implementation

- **Prompt:** Implement the frontend UI for **Letterly (AI Cover Letter Studio)** without Gemini or backend API integration.
- **Decisions:** Built a two-column editorial SaaS interface with semantic HTML5, CSS variables, Lucide icons, accessible validation messages, and an empty output workspace.

---

## Phase 1B — Functional MVP / Template Generator

- **Prompt:** Implement a working offline template-based cover letter generator using JavaScript without AI or backend dependencies.
- **Decisions:** Added `client/src/templateEngine.js`, `client/src/exportUtils.js`, and centralized `appState` in `client/src/main.js` with live word count, editing, Copy, `.txt` download, Regenerate, and Reset.

---

## Phase 2 — Gemini AI Integration & Secure Backend

- **Prompt:** Upgrade the template MVP with a Node.js + Express backend integrating the official Google Gemini API while preserving all Phase 1 functionality.
- **Decisions:**
  - Created `backend/` (`server.js`, `routes/coverLetter.js`, `controllers/coverLetterController.js`, `services/geminiService.js`, `middleware/validateCoverLetter.js`, `middleware/errorHandler.js`) on `PORT=5000`.
  - Separated `systemInstruction` from `<candidate_profile>` and `<job_description>` user data to prevent fabrication and defend against prompt injection.
  - Added `helmet`, `cors` origin restriction, `50kb` JSON body limit, server-side input validation, rate limiting, and sanitized error responses.

---

## Phase 3 — Resume PDF Upload, Parsing & Personalization

- **Prompt:** Add optional PDF resume upload, text extraction, and resume-aware AI personalization while preserving Phase 1 Template Mode and strict privacy.
- **Decisions:**
  - Chose **`unpdf`** (built on Mozilla `PDF.js`, pure ESM, zero native dependencies, Node 24 compatible) paired with **`multer`** (`memoryStorage()`, 5 MB cap, 1 file limit).
  - Validated `.pdf` extension, `application/pdf` MIME type, and `%PDF-` magic header bytes; capped extracted text at 8,000 characters inside `<resume_context>` with zero disk/localStorage persistence.

---

## Final Phase — Full QA, Security Review, GitHub & Deployment Preparation

- **Prompt:** Audit functionality, API endpoints, security, dependencies, README completeness, GitHub readiness, deployment configuration, and prepare a 3-minute QA demo script.
- **Fixes Applied During Audit:**
  - Removed unused `jspdf` dependency from `client/package.json` (`20` unused packages removed).
  - Updated `backend/server.js` CORS rejection to return `403 CORS_FORBIDDEN` instead of a generic `500` error, and enabled `app.set('trust proxy', 1)` for accurate IP rate limiting behind deployment proxies.
  - Fixed a subtle Gemini 2.5 Flash token-budget issue discovered during live QA: `gemini-2.5-flash` counts internal thinking tokens against `maxOutputTokens`, which clipped an earlier draft at 104 words when `maxOutputTokens` was `800`. Increased `maxOutputTokens` to `2048` with `thinkingBudget: 512`, resulting in complete 219-word cover letters on re-test.
