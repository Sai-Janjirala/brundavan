import config from '../config/env.js';

export function isAdminEmail(email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return Boolean(normalized) && config.adminEmails.includes(normalized);
}

export function effectiveRole(user) {
  return user.role === 'admin' && isAdminEmail(user.email) ? 'admin' : 'customer';
}

export function applyAdminEmailRole(user, email = user?.email) {
  if (!user || user.role === 'admin' || !isAdminEmail(email)) return false;
  user.role = 'admin';
  return true;
}
