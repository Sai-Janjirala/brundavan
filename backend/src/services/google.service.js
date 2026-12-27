import config from '../config/env.js';
import { getGoogleClient, isGoogleAuthConfigured } from '../config/google.js';
import ApiError from '../utils/ApiError.js';

function deriveDisplayName({ name, email }) {
  const explicit = typeof name === 'string' ? name.trim() : '';
  if (explicit.length >= 2) return explicit.slice(0, 80);

  const localPart =
    typeof email === 'string'
      ? email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .trim()
      : '';
  if (localPart.length >= 2) return localPart.slice(0, 80);

  return 'Brundavan Customer';
}

export async function verifyGoogleIdToken(idToken) {
  if (!isGoogleAuthConfigured()) {
    throw ApiError.serviceUnavailable('Google Sign-In is not configured on the server.');
  }

  const client = getGoogleClient();
  let payload;

  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: config.google.clientId,
    });
    payload = ticket.getPayload();
  } catch (error) {
    console.warn('[auth:google] ID token verification failed:', error?.message || error);
    throw ApiError.unauthorized('Google sign-in could not be verified. Please try again.');
  }

  if (!payload?.sub || !payload?.email) {
    throw ApiError.unauthorized('Google did not return an email address for this account.');
  }

  if (payload.email_verified !== true) {
    throw ApiError.unauthorized('Your Google email address is not verified.');
  }

  const email = String(payload.email).trim().toLowerCase();

  return {
    googleId: String(payload.sub),
    email,
    name: deriveDisplayName({ name: payload.name, email }),
    avatarUrl: typeof payload.picture === 'string' ? payload.picture.slice(0, 500) : '',
  };
}
