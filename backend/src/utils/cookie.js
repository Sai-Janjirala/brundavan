import config from '../config/env.js';

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: config.jwt.cookieSecure,
    sameSite: config.jwt.cookieSameSite,
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(config.jwt.cookieName, token, {
    ...baseCookieOptions(),
    maxAge: config.jwt.cookieMaxAgeDays * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(config.jwt.cookieName, baseCookieOptions());
}

export function extractToken(req) {
  const header = req.headers?.authorization;
  if (typeof header === 'string') {
    const [scheme, value] = header.split(' ');
    if (/^Bearer$/i.test(scheme || '') && value && value.trim()) {
      return value.trim();
    }
  }

  const cookieToken = req.cookies?.[config.jwt.cookieName];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return null;
}
