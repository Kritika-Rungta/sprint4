import multer from 'multer';
import { AppError } from './errorHandler.js';

const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB strict limit

const upload = multer({
  // Process strictly in RAM—never write uploaded resumes to disk
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    const hasPdfExtension =
      typeof file.originalname === 'string' &&
      file.originalname.toLowerCase().endsWith('.pdf');
    const hasPdfMime = file.mimetype === 'application/pdf';

    if (!hasPdfExtension || !hasPdfMime) {
      return callback(
        new AppError('Only valid PDF files (.pdf) are allowed.', 400, 'INVALID_FILE_TYPE')
      );
    }

    return callback(null, true);
  },
});

/**
 * Wraps Multer upload so size/count/type errors flow cleanly through Express errorHandler.
 */
export function uploadResumeMiddleware(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) {
      if (!req.file) {
        return next(new AppError('Please attach a PDF resume file.', 400, 'MISSING_FILE'));
      }
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError('Resume file exceeds the 5 MB size limit.', 413, 'FILE_TOO_LARGE')
        );
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          new AppError('Only one PDF resume file may be uploaded at a time.', 400, 'INVALID_UPLOAD')
        );
      }
      return next(new AppError('Unable to process the uploaded file.', 400, 'UPLOAD_ERROR'));
    }

    return next(err);
  });
}
