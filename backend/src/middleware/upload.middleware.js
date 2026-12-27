import multer from 'multer';

import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.store.maxUploadSizeMb * 1024 * 1024,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(ApiError.badRequest('Only JPG, PNG, WEBP or AVIF images are allowed.'));
    }
    return callback(null, true);
  },
});

export const uploadSingleImage = (fieldName = 'image') => upload.single(fieldName);

export default upload;
