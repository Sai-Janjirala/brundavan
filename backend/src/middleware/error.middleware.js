import ApiError from '../utils/ApiError.js';
import config from '../config/env.js';
import { redactSecrets, safeErrorText } from '../utils/redact.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function normalizeError(error) {
  if (error instanceof ApiError) return error;

  if (error?.name === 'ValidationError' && error.errors) {
    const errors = Object.values(error.errors).map((item) => ({
      field: item.path || 'field',
      message: item.message,
    }));
    return ApiError.unprocessable('Validation failed.', errors);
  }

  if (error?.name === 'CastError') {
    return ApiError.badRequest(`Invalid value supplied for "${error.path}".`);
  }

  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern || error.keyValue || {});
    const detail = fields.length ? ` (${fields.join(', ')})` : '';
    return ApiError.conflict(`A record with these details already exists${detail}.`);
  }

  if (error?.name === 'MulterError') {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return new ApiError(
        413,
        `Image is too large. Maximum allowed size is ${config.store.maxUploadSizeMb} MB.`,
      );
    }
    return ApiError.badRequest(error.message || 'File upload failed.');
  }

  if (error?.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Your session has expired. Please sign in again.');
  }
  if (error?.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid authentication token. Please sign in again.');
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return ApiError.badRequest('Invalid JSON payload.');
  }

  if (error?.type === 'entity.too.large') {
    return new ApiError(413, 'Request payload is too large.');
  }

  if (
    ['MongoNetworkError', 'MongoServerSelectionError', 'MongooseServerSelectionError'].includes(
      error?.name,
    ) ||
    (error?.name === 'MongooseError' &&
      /buffering timed out|before initial connection|client must be connected/i.test(
        error.message || '',
      ))
  ) {
    return ApiError.serviceUnavailable('Database is temporarily unavailable. Please try again shortly.');
  }

  if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 600) {
    const message =
      error.expose || error.status < 500 ? error.message || 'Request failed.' : 'Request failed.';
    return new ApiError(error.status, message);
  }

  return ApiError.internal('Something went wrong. Please try again.');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const normalized = normalizeError(error);

  if (!(error instanceof ApiError) || normalized.statusCode >= 500) {
    console.error(
      `[error] ${req.method} ${req.originalUrl} -> ${normalized.statusCode} ${redactSecrets(normalized.message)}`,
    );
    console.error(safeErrorText(error));
  }

  const payload = {
    success: false,
    message: normalized.message,
  };
  if (normalized.errors?.length) payload.errors = normalized.errors;
  if (normalized.code) payload.code = normalized.code;

  return res.status(normalized.statusCode).json(payload);
}
