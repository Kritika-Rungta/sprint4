import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import coverLetterRoutes from './routes/coverLetter.js';

const app = express();
const port = Number(process.env.PORT) || 5000;

// Trust first reverse-proxy hop in production (Render/Railway/Fly) so IP rate limiting works accurately
app.set('trust proxy', 1);
const allowedOrigins = [
  ...(process.env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  'https://sprint4-swart.vercel.app',
];

// Security headers
app.use(helmet());

// Restrict browser cross-origin access to configured frontend origins
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / non-browser tools (e.g., curl) and configured origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS.', 403, 'CORS_FORBIDDEN'));
    },
  })
);

// Limit JSON payload size to protect server memory
app.use(express.json({ limit: '50kb' }));

// Safe health-check route (never exposes secrets)
app.get('/api/health', (_req, res) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const aiConfigured = Boolean(apiKey && apiKey !== 'your_actual_gemini_api_key_here');

  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'letterly-backend',
    aiConfigured,
  });
});

app.use('/api/cover-letter', coverLetterRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Letterly backend listening on http://localhost:${port}`);
});
