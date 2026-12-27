const PROHIBITED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (!isPlainObject(value)) {
    return value;
  }

  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (PROHIBITED_KEYS.has(key) || key.startsWith('$') || key.includes('.')) continue;
    clean[key] = sanitizeValue(entry);
  }
  return clean;
}

export function sanitizeBody(req, _res, next) {
  if (req.body && isPlainObject(req.body)) {
    req.body = sanitizeValue(req.body);
  }
  next();
}

export default sanitizeBody;
