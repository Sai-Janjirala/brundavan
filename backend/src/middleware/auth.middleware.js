import mongoose from 'mongoose';

import User from '../models/User.js';
import { applyAdminEmailRole } from '../utils/admin.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { extractToken } from '../utils/cookie.js';
import { verifyAuthToken } from '../utils/token.js';

async function resolveUser(token) {
  const payload = verifyAuthToken(token);
  if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) {
    throw ApiError.unauthorized('Invalid authentication token. Please sign in again.');
  }
  return User.findById(payload.sub);
}

export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw ApiError.unauthorized('Please sign in to continue.');
  }

  const user = await resolveUser(token);
  if (!user) {
    throw ApiError.unauthorized('The account for this session no longer exists. Please sign in again.');
  }
  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
  }
  if (applyAdminEmailRole(user)) {
    await user.save({ validateBeforeSave: false });
  }

  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const user = await resolveUser(token);
    if (user && user.isActive) req.user = user;
  } catch {
    // Optional auth never blocks the request; an invalid token is treated as anonymous.
  }

  return next();
});
