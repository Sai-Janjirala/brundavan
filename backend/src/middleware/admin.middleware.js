import { effectiveRole } from '../utils/admin.js';
import ApiError from '../utils/ApiError.js';

export function requireRole(...roles) {
  const allowed = roles.flat().filter(Boolean);

  return function authorizeRole(req, _res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized('Please sign in to continue.'));
    }
    if (!allowed.includes(effectiveRole(req.user))) {
      return next(ApiError.forbidden('You do not have permission to perform this action.'));
    }
    return next();
  };
}

export function isAdmin(req, _res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized('Please sign in to continue.'));
  }
  if (effectiveRole(req.user) !== 'admin') {
    return next(ApiError.forbidden('Admin access is required for this action.'));
  }
  return next();
}

export const adminOnly = isAdmin;

export default isAdmin;
