import { effectiveRole } from './admin.js';
import jwt from 'jsonwebtoken';

import config from '../config/env.js';
import ApiError from './ApiError.js';

export const TOKEN_ISSUER = 'brundavan-api';
export const TOKEN_AUDIENCE = 'brundavan-web';

export function signAuthToken(user) {
  const subject = String(user?._id ?? user?.id ?? '');
  if (!subject) {
    throw new Error('Cannot sign an auth token for a user without an id.');
  }

  const role = effectiveRole(user);
  return jwt.sign(
    {
      sub: subject,
      role,
      isAdmin: role === 'admin',
    },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expiresIn,
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    },
  );
}

export function verifyAuthToken(token) {
  try {
    return jwt.verify(token, config.jwt.secret, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Your session has expired. Please sign in again.');
    }
    throw ApiError.unauthorized('Invalid authentication token. Please sign in again.');
  }
}
