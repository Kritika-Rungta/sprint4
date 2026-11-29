/**
 * Custom operational error class with safe HTTP status codes for client responses.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Fallback middleware for unmatched API routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

/**
 * Centralized Express error handler.
 * Never returns internal stack traces, API keys, or sensitive resume data.
 */
export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON bodies from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON payload.',
      code: 'INVALID_JSON',
    });
  }

  // Handle oversized request bodies
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({
      success: false,
      error: 'Request payload is too large.',
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      code: err.code,
    });
  }

  // Log only safe operational summary without secrets or user content
  console.error(`[ServerError] ${req.method} ${req.path} -> ${err.name || 'Error'}`);

  return res.status(500).json({
    success: false,
    error: 'An unexpected server error occurred. Please try again shortly.',
    code: 'INTERNAL_ERROR',
  });
}
