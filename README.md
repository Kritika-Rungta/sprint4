# Letterly — AI Cover Letter Studio

## 1. Overview
**Letterly** is a full-stack SaaS web application that helps job seekers draft personalized, professional cover letters from their personal details, target job description, and optional uploaded PDF resume. It supports both an offline **Template Mode** and a server-mediated **AI Mode** powered by Google Gemini.

## 2. Problem Statement
Writing tailored cover letters for each application takes time, and generic AI chat tools often invent credentials or encourage pasting sensitive API keys into insecure demos. Letterly solves both problems by pairing a distraction-free editorial workspace with strict non-fabrication prompts, offline template fallback, and server-side secret isolation.

## 3. Features
- **Candidate & Role Form:** Full Name, optional Email, Job Title, Target Company, Experience Level (`Student / Fresher`, `Entry Level`, `Experienced`), Tone (`Professional`, `Confident`, `Concise`, `Enthusiastic`), Key Skills, and Job Description.
- **Dual Generation Modes:**
  - **Template Mode (Offline):** Works locally in the browser with zero API calls or internet dependency after initial page load.
  - **AI Mode (Gemini):** Generates tailored letters through a secure Express backend using Google Gemini (`gemini-2.5-flash`).
- **PDF Resume Upload & Personalization:** Drag-and-drop or browse `.pdf` resumes (max 5 MB), extract readable text in RAM via `unpdf`, optionally preview extracted text, and inject relevant resume context into AI Mode prompts.
- **Interactive Output Workspace:** Editable cover letter sheet, live word count, **Regenerate**, **Copy**, **Download (.txt)**, **Reset** confirmation, and clear error recovery (**Retry AI** / **Use Template Mode**).

## 4. Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Vite (`6.x`), Lucide Icons (`lucide`)
- **Backend:** Node.js (`v24.13.0`), Express.js (`4.x`), `@google/genai`, `multer`, `unpdf`, `helmet`, `cors`, `dotenv`, `express-rate-limit`

## 5. Architecture
```text
Browser (Vite SPA :5173)
  ├── Template Mode ──► Local JS Template Engine (offline)
  └── AI / Resume Mode ──► /api (Vite dev proxy or VITE_API_BASE_URL)
                              │
                              ▼
                      Express API (:5000)
                        ├── helmet + CORS + trust proxy + rate limiter
                        ├── POST /api/cover-letter/parse-resume (multer RAM + unpdf)
                        └── POST /api/cover-letter/generate (validation + @google/genai)
                                                                    │
                                                                    ▼
                                                            Google Gemini API
```

## 6. Folder Structure
```text
sprint4/
├── backend/
│   ├── controllers/
│   │   └── coverLetterController.js
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   ├── uploadResume.js
│   │   └── validateCoverLetter.js
│   ├── routes/
│   │   └── coverLetter.js
│   ├── services/
│   │   ├── geminiService.js
│   │   └── pdfService.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── client/
│   ├── src/
│   │   ├── api.js
│   │   ├── exportUtils.js
│   │   ├── main.js
│   │   ├── styles.css
│   │   └── templateEngine.js
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── Prompts.md
└── README.md
```

## 7. Installation
Prerequisites: Node.js `v22+` and npm `v10+`.

```bash
cd backend
npm install

cd ../client
npm install
```

## 8. Environment Setup
1. Copy `backend/.env.example` to `backend/.env`:
   ```env
   PORT=5000
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ALLOWED_ORIGIN=http://localhost:5173
   ```
2. The frontend defaults to the deployed backend at `https://sprint4-p3ht.onrender.com`. To use another backend, set `VITE_API_BASE_URL` in the frontend deployment environment and rebuild.
3. **Never** put `GEMINI_API_KEY` in `client/` or any `VITE_` variable—Vite bundles `VITE_*` values into public browser JavaScript.

## 9. How to Start Backend
```bash
cd backend
npm run dev
```
Runs on `http://localhost:5000` (use `npm start` in production).

## 10. How to Start Frontend
```bash
cd client
npm run dev
```
Runs on `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:5000`.

## 11. API Documentation

| Method | Endpoint | Body / Form | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | `200 { success, status, service, aiConfigured }` | `403 CORS_FORBIDDEN` |
| `POST` | `/api/cover-letter/generate` | JSON (`name`, `email?`, `jobTitle`, `company`, `skills`, `jobDescription`, `tone`, `experienceLevel`, `resumeText?`) | `200 { success, coverLetter, generationMode: "AI", metadata }` | `400`, `413`, `429`, `502`, `503`, `504` |
| `POST` | `/api/cover-letter/parse-resume` | `multipart/form-data` (`resume` `.pdf` <= 5 MB) | `200 { success, resumeText, metadata }` | `400`, `413`, `422`, `429` |

## 12. Phase 1 — Template Mode
Deterministic JavaScript interpolation in `client/src/templateEngine.js` builds letters strictly from user-supplied fields, matches overlapping keywords from the job description, and supports 4 tones, 3 experience levels, and phrasing variations on **Regenerate**. It requires no backend or internet connection after page load.

## 13. Phase 2 — AI Mode
`backend/services/geminiService.js` initializes `GoogleGenAI` from `@google/genai` with `process.env.GEMINI_API_KEY`, separates `systemInstruction` from delimited `<candidate_profile>`, `<job_description>`, and `<resume_context>` blocks, sets `maxOutputTokens: 2048` with `thinkingBudget: 512`, and enforces a 30s timeout.

## 14. Phase 3 — Resume Parsing
`backend/middleware/uploadResume.js` keeps uploaded PDFs in RAM via `multer.memoryStorage()` (1 file, max 5 MB). `backend/services/pdfService.js` validates the `%PDF-` header signature, extracts text via `unpdf`, normalizes whitespace, rejects image-only/corrupted PDFs, caps text at 8,000 characters, and destroys the PDF proxy immediately.

## 15. Security Considerations
- `GEMINI_API_KEY` exists exclusively in `backend/.env` (`backend/.env` is ignored by `.gitignore`).
- `helmet` security headers, origin-restricted `cors`, `50kb` JSON body cap, `5 MB` upload cap, and IP-based `express-rate-limit` (`trust proxy` enabled).
- Uploaded PDFs are never saved to disk or executed; extracted text is never logged, stored in a database, or saved in `localStorage`/`sessionStorage`.
- Model output is rendered strictly via `.value` / `.textContent` (never parsed as raw HTML).

## 16. Testing
- **Automated build & backend checks run:**
  - `cd client && npm run build` (production bundle compiles cleanly)
  - `GET /api/health` (`200`), CORS rejection (`403`), unknown route (`404`), malformed JSON (`400`), validation errors (`400`), oversized payload (`413`), missing API key (`503`), rate limit (`429`)
  - Live `POST /api/cover-letter/generate` with `gemini-2.5-flash` and resume context (`200`, complete 219-word cover letter)
  - `POST /api/cover-letter/parse-resume`: valid text PDF (`200`), blank PDF (`422`), corrupted PDF (`422`), spoofed `.pdf` (`400`), wrong extension (`400`), >5 MB file (`413`)
- **Manual browser verification recommended:** Start both servers and test interactive clicks, mobile viewport (`375px`), Copy/Download/Reset dialogs, and console cleanliness in your browser.

## 17. Troubleshooting
- **Missing API key (`503`):** Copy `backend/.env.example` to `backend/.env`, add your `GEMINI_API_KEY`, and restart the backend.
- **Backend unreachable:** Confirm `cd backend && npm run dev` is running on port `5000`.
- **Empty PDF extraction (`422`):** Scanned/image-only PDFs lack selectable text; upload a text-based PDF or enter details directly in the form.

## 18. Deployment Preparation
- **Frontend (`client/`):** Deploy to **Vercel**, **Netlify**, or **Cloudflare Pages** using build command `npm run build`, output directory `dist`, and root directory `client`. The current deployment uses `https://sprint4-swart.vercel.app`.
- **Backend (`backend/`):** Deploy to **Render**, **Railway**, or **Fly.io** (Node 22+) using root directory `backend`, build `npm install`, and start `npm start`. Set `GEMINI_API_KEY` and `ALLOWED_ORIGIN=https://sprint4-swart.vercel.app` in the backend environment. The current backend CORS configuration also allows this frontend origin. Verify `GET /api/health` after deploying.

## 19. Known Limitations
- Image-only / scanned PDFs cannot be parsed without OCR.
- `express-rate-limit` uses in-memory storage (resets on server restart; single-instance scope).
- Live AI output depends on external Google Gemini API availability and account quota.
