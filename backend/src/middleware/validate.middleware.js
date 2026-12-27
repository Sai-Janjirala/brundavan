import { validationResult } from 'express-validator';

import ApiError from '../utils/ApiError.js';

export function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((item) => ({
    field: item.path || item.location || 'body',
    message: item.msg,
  }));

  return next(ApiError.unprocessable('Validation failed.', errors));
}

export default validate;
