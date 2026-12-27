import { OAuth2Client } from 'google-auth-library';

import config from './env.js';

let cachedClient = null;

export function isGoogleAuthConfigured() {
  return Boolean(config.google.clientId);
}

export function getGoogleClient() {
  if (!config.google.clientId) return null;
  if (!cachedClient) {
    cachedClient = new OAuth2Client(config.google.clientId);
  }
  return cachedClient;
}
