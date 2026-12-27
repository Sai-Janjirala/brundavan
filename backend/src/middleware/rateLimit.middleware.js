import rateLimit from 'express-rate-limit';

import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const windowMs = config.rateLimit.windowMinutes * 60 * 1000;

function createLimiter({ limit, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler: (_req, _res, next) => {
      next(new ApiError(429, message, { code: 'RATE_LIMITED' }));
    },
  });
}

export const globalLimiter = createLimiter({
  limit: config.rateLimit.max,
  message: 'Too many requests. Please try again later.',
});

export const authLimiter = createLimiter({
  limit: config.rateLimit.authMax,
  message: 'Too many authentication attempts. Please try again later.',
  skipSuccessfulRequests: true,
});

export const otpSendLimiter = createLimiter({
  limit: config.rateLimit.otpSendMax,
  message: 'Too many OTP requests. Please try again later.',
});

export const otpVerifyLimiter = createLimiter({
  limit: config.rateLimit.otpVerifyMax,
  message: 'Too many OTP verification attempts. Please try again later.',
});

export const paymentLimiter = createLimiter({
  limit: config.rateLimit.paymentMax,
  message: 'Too many payment requests. Please try again later.',
});
