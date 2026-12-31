import dotenv from 'dotenv';

dotenv.config();

class ConfigError extends Error {
  constructor(message) {
    super(`[config] ${message}`);
    this.name = 'ConfigError';
  }
}

function required(name) {
  const value = process.env[name];
  if (value === undefined || String(value).trim() === '') {
    throw new ConfigError(`Missing required environment variable: ${name}`);
  }
  return String(value).trim();
}

function toBool(name, fallback = false) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = String(raw).trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(value)) return true;
  if (['false', '0', 'no', 'off'].includes(value)) return false;
  throw new ConfigError(`Invalid boolean environment variable ${name}: "${raw}"`);
}

function toNumber(name, fallback, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new ConfigError(`Invalid value for ${name}: "${raw}"`);
  }
  return value;
}

function parseCourierList(raw) {
  const seen = new Set();
  const tokens = [];
  for (const entry of String(raw ?? '').split(',')) {
    const token = entry.trim().toLowerCase();
    if (!token) continue;
    const key = token.replace(/[^a-z0-9]+/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    tokens.push(token);
  }
  return tokens;
}

const nodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
const isProd = nodeEnv === 'production';

function parseCorsOrigin(raw) {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new ConfigError(
      `Invalid CORS origin "${raw}". Use absolute http(s) origins separated by commas.`,
    );
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname && url.pathname !== '/')
  ) {
    throw new ConfigError(
      `Invalid CORS origin "${raw}". Use only scheme + host[:port], separated by commas, with no path.`,
    );
  }
  return url.origin;
}

const rawCorsOrigins =
  process.env.CORS_ORIGINS ||
  process.env.CORS_ORIGIN ||
  (isProd ? '' : 'http://localhost:5173');
const corsOrigins = rawCorsOrigins.split(',').map(parseCorsOrigin).filter(Boolean);

if (isProd && corsOrigins.length === 0) {
  throw new ConfigError(
    'CORS_ORIGINS (or CORS_ORIGIN) must contain at least one allowed origin in production',
  );
}
if (corsOrigins.length === 0) {
  corsOrigins.push('http://localhost:5173');
}

const PLACEHOLDER_PATTERN = /(replace-with|change[-_]?me|placeholder|<user>|xxxxx|^your[-_])/i;

const mongoUri = (process.env.MONGODB_URI || '').trim() || (process.env.MONGO_URI || '').trim();
if (!mongoUri) {
  throw new ConfigError('Missing required environment variable: MONGODB_URI');
}
if (PLACEHOLDER_PATTERN.test(mongoUri)) {
  throw new ConfigError(
    'MONGODB_URI still contains placeholder credentials. Set a real MongoDB connection string in backend/.env.',
  );
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new ConfigError('JWT_SECRET must be at least 32 characters long');
}
if (PLACEHOLDER_PATTERN.test(jwtSecret)) {
  throw new ConfigError(
    'JWT_SECRET is still a placeholder value. Generate a random secret (at least 32 characters) for backend/.env.',
  );
}

const cookieSameSite = (process.env.COOKIE_SAME_SITE || (isProd ? 'none' : 'lax'))
  .trim()
  .toLowerCase();
if (!['lax', 'strict', 'none'].includes(cookieSameSite)) {
  throw new ConfigError('COOKIE_SAME_SITE must be one of: lax, strict, none');
}

const cookieSecure = cookieSameSite === 'none' ? true : toBool('COOKIE_SECURE', isProd);

const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
const razorpayKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const razorpayWebhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
if (isProd && (!razorpayKeyId || !razorpayKeySecret)) {
  throw new ConfigError('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required in production');
}
if (isProd && !razorpayWebhookSecret) {
  throw new ConfigError('RAZORPAY_WEBHOOK_SECRET is required in production');
}

const imageStorage = (process.env.IMAGE_STORAGE || 'mock').trim().toLowerCase();
if (!['mock', 'cloudinary'].includes(imageStorage)) {
  throw new ConfigError("IMAGE_STORAGE must be 'mock' or 'cloudinary'");
}

const cloudinary = {
  cloudName: '',
  apiKey: '',
  apiSecret: '',
  folder: (process.env.CLOUDINARY_FOLDER || 'brundavan').trim(),
};
if (imageStorage === 'cloudinary') {
  cloudinary.cloudName = required('CLOUDINARY_CLOUD_NAME');
  cloudinary.apiKey = required('CLOUDINARY_API_KEY');
  cloudinary.apiSecret = required('CLOUDINARY_API_SECRET');
}

const otpProvider = (process.env.OTP_PROVIDER || 'mock').trim().toLowerCase();
if (!['mock', 'msg91', 'twilio', 'none'].includes(otpProvider)) {
  throw new ConfigError('OTP_PROVIDER must be one of: mock, msg91, twilio, none');
}

const otpEnabled = otpProvider !== 'none';
const otpDevMode = toBool('DEV_MOCK_OTP', !isProd);
if (isProd && otpProvider === 'mock') {
  throw new ConfigError(
    "OTP_PROVIDER cannot be 'mock' in production; configure msg91 or twilio, or set OTP_PROVIDER=none to disable phone OTP",
  );
}
if (isProd && otpDevMode) {
  throw new ConfigError('DEV_MOCK_OTP must be false in production');
}

const msg91 = {
  authKey: (process.env.MSG91_AUTH_KEY || '').trim(),
  templateId: (process.env.MSG91_TEMPLATE_ID || '').trim(),
  senderId: (process.env.MSG91_SENDER_ID || '').trim(),
};
if (otpProvider === 'msg91' && (!msg91.authKey || !msg91.templateId)) {
  throw new ConfigError('MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are required when OTP_PROVIDER=msg91');
}

const twilio = {
  accountSid: (process.env.TWILIO_ACCOUNT_SID || '').trim(),
  authToken: (process.env.TWILIO_AUTH_TOKEN || '').trim(),
  fromNumber: (process.env.TWILIO_FROM_NUMBER || '').trim(),
  messagingServiceSid: (process.env.TWILIO_MESSAGING_SERVICE_SID || '').trim(),
};
if (otpProvider === 'twilio') {
  if (!twilio.accountSid || !twilio.authToken) {
    throw new ConfigError('TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required when OTP_PROVIDER=twilio');
  }
  if (!twilio.fromNumber && !twilio.messagingServiceSid) {
    throw new ConfigError('TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID is required when OTP_PROVIDER=twilio');
  }
}

const nimbusPostApiKey = (process.env.NIMBUSPOST_API_KEY || '').trim();
const nimbusPostApiSecret = (process.env.NIMBUSPOST_API_SECRET || '').trim();
const nimbusPostWarehouseName = (process.env.NIMBUSPOST_WAREHOUSE_NAME || '').trim();

if (Boolean(nimbusPostApiKey) !== Boolean(nimbusPostApiSecret)) {
  throw new ConfigError('NIMBUSPOST_API_KEY and NIMBUSPOST_API_SECRET must both be set');
}
if (nimbusPostApiKey && PLACEHOLDER_PATTERN.test(nimbusPostApiKey)) {
  throw new ConfigError('NIMBUSPOST_API_KEY is still a placeholder value. Set the real key in backend/.env.');
}
if (nimbusPostApiSecret && PLACEHOLDER_PATTERN.test(nimbusPostApiSecret)) {
  throw new ConfigError(
    'NIMBUSPOST_API_SECRET is still a placeholder value. Set the real secret in backend/.env.',
  );
}
if (nimbusPostWarehouseName && PLACEHOLDER_PATTERN.test(nimbusPostWarehouseName)) {
  throw new ConfigError(
    'NIMBUSPOST_WAREHOUSE_NAME is still a placeholder value. Set the registered warehouse name in backend/.env.',
  );
}
if (isProd && (!nimbusPostApiKey || !nimbusPostApiSecret)) {
  throw new ConfigError('NIMBUSPOST_API_KEY and NIMBUSPOST_API_SECRET are required in production');
}
if (isProd && !nimbusPostWarehouseName) {
  throw new ConfigError('NIMBUSPOST_WAREHOUSE_NAME is required in production');
}

const nimbusPostBaseUrl = (process.env.NIMBUSPOST_BASE_URL || 'https://api-v2.nimbuspost.com/v2')
  .trim()
  .replace(/\/+$/, '');
if (!/^https?:\/\/\S+$/i.test(nimbusPostBaseUrl)) {
  throw new ConfigError('NIMBUSPOST_BASE_URL must be a valid http(s) URL');
}

const nimbusPostPickupPincode = (process.env.NIMBUSPOST_PICKUP_PINCODE || '').trim();
if (nimbusPostPickupPincode && !/^[1-8]\d{5}$/.test(nimbusPostPickupPincode)) {
  throw new ConfigError('NIMBUSPOST_PICKUP_PINCODE must be a valid 6-digit Indian pincode');
}

// Ekart is excluded by default even when the environment variable is not set.
const nimbusPostBlockedCouriers = parseCourierList(
  process.env.NIMBUSPOST_BLOCKED_COURIERS === undefined
    ? 'ekart'
    : process.env.NIMBUSPOST_BLOCKED_COURIERS,
);
const nimbusPostPreferredCouriers = parseCourierList(
  process.env.NIMBUSPOST_PREFERRED_COURIERS || '',
);

function normalizeAdminEmail(value) {
  return String(value || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim()
    .toLowerCase();
}

function parseAdminEmailList(raw) {
  return String(raw || '')
    .split(/[\s,;]+/)
    .map(normalizeAdminEmail)
    .filter(Boolean);
}

const primaryAdminEmail = normalizeAdminEmail(process.env.ADMIN_EMAIL);
const adminEmails = Array.from(
  new Set([
    ...parseAdminEmailList(process.env.ADMIN_EMAILS),
    ...(primaryAdminEmail ? [primaryAdminEmail] : []),
  ]),
);

const nimbusPostWebhookSecret = (process.env.NIMBUSPOST_WEBHOOK_SECRET || '').trim();
if (nimbusPostWebhookSecret && PLACEHOLDER_PATTERN.test(nimbusPostWebhookSecret)) {
  throw new ConfigError(
    'NIMBUSPOST_WEBHOOK_SECRET is still a placeholder value. Set the real webhook secret in backend/.env.',
  );
}
if (isProd && !nimbusPostWebhookSecret) {
  throw new ConfigError('NIMBUSPOST_WEBHOOK_SECRET is required in production');
}

const config = {
  nodeEnv,
  isProd,
  port: toNumber('PORT', 5000, { min: 1, max: 65535, integer: true }),
  trustProxy: isProd || process.env.RENDER === 'true' || toBool('TRUST_PROXY', false),
  corsOrigins,
  mongoUri,
  mongoDbName: (process.env.MONGODB_DB_NAME || '').trim() || undefined,
  jwt: {
    secret: jwtSecret,
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d').trim(),
    cookieName: (process.env.COOKIE_NAME || 'bf_token').trim(),
    cookieSameSite,
    cookieSecure,
    cookieMaxAgeDays: toNumber('COOKIE_MAX_AGE_DAYS', 7, { min: 1, max: 90, integer: true }),
  },
  admin: {
    name: (process.env.ADMIN_NAME || 'Brundavan Admin').trim(),
    email: primaryAdminEmail || 'admin@brundavanfashions.in',
    phone: (process.env.ADMIN_PHONE || '9876543210').trim(),
    password: process.env.ADMIN_PASSWORD || '',
  },
  adminEmails,
  razorpay: {
    keyId: razorpayKeyId,
    keySecret: razorpayKeySecret,
    webhookSecret: razorpayWebhookSecret,
  },
  nimbuspost: {
    apiKey: nimbusPostApiKey,
    apiSecret: nimbusPostApiSecret,
    warehouseName: nimbusPostWarehouseName,
    pickupPincode: nimbusPostPickupPincode,
    baseUrl: nimbusPostBaseUrl,
    webhookSecret: nimbusPostWebhookSecret,
    blockedCouriers: nimbusPostBlockedCouriers,
    preferredCouriers: nimbusPostPreferredCouriers,
    trackingCacheMinutes: toNumber('NIMBUSPOST_TRACKING_CACHE_MINUTES', 5, {
      min: 0,
      max: 60,
    }),
    defaultWeightGrams: toNumber('NIMBUSPOST_DEFAULT_WEIGHT_GRAMS', 500, {
      min: 1,
      max: 50000,
    }),
    defaultLengthCm: toNumber('NIMBUSPOST_DEFAULT_LENGTH_CM', 30, { min: 0.1, max: 200 }),
    defaultWidthCm: toNumber('NIMBUSPOST_DEFAULT_WIDTH_CM', 25, { min: 0.1, max: 200 }),
    defaultHeightCm: toNumber('NIMBUSPOST_DEFAULT_HEIGHT_CM', 5, { min: 0.1, max: 200 }),
  },
  google: {
    clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  },
  imageStorage,
  cloudinary,
  otp: {
    provider: otpProvider,
    enabled: otpEnabled,
    devMode: otpDevMode,
    ttlMinutes: toNumber('OTP_TTL_MINUTES', 5, { min: 1, max: 30, integer: true }),
    length: toNumber('OTP_LENGTH', 6, { min: 4, max: 8, integer: true }),
    maxVerifyAttempts: toNumber('OTP_MAX_VERIFY_ATTEMPTS', 5, { min: 1, max: 10, integer: true }),
    resendCooldownSeconds: toNumber('OTP_RESEND_COOLDOWN_SECONDS', 60, {
      min: 15,
      max: 600,
      integer: true,
    }),
    maxSendsPerWindow: toNumber('OTP_MAX_SENDS_PER_WINDOW', 5, {
      min: 1,
      max: 20,
      integer: true,
    }),
    sendWindowMinutes: toNumber('OTP_SEND_WINDOW_MINUTES', 15, {
      min: 1,
      max: 1440,
      integer: true,
    }),
    hashSecret: (process.env.OTP_HASH_SECRET || '').trim() || jwtSecret,
    senderName: (process.env.SMS_SENDER_NAME || 'Brundavan Fashions').trim(),
    msg91,
    twilio,
  },
  store: {
    // Keep the existing checkout usable during the transition from test to live keys.
    codEnabled: toBool('STORE_ALLOW_COD', isProd && razorpayKeyId.startsWith('rzp_test_')),
    customerCancellation: toBool('STORE_ALLOW_CUSTOMER_CANCELLATION', false),
    shippingFee: toNumber('SHIPPING_FEE', 79, { min: 0 }),
    freeShippingThreshold: toNumber('FREE_SHIPPING_THRESHOLD', 1999, { min: 0 }),
    codFee: toNumber('COD_FEE', 0, { min: 0 }),
    defaultLowStockThreshold: toNumber('DEFAULT_LOW_STOCK_THRESHOLD', 5, {
      min: 0,
      integer: true,
    }),
    maxQtyPerItem: toNumber('MAX_QTY_PER_ITEM', 10, { min: 1, max: 100, integer: true }),
    maxUploadSizeMb: toNumber('MAX_UPLOAD_SIZE_MB', 5, { min: 1, max: 20, integer: true }),
  },
  rateLimit: {
    windowMinutes: toNumber('RATE_LIMIT_WINDOW_MINUTES', 15, { min: 1 }),
    max: toNumber('RATE_LIMIT_MAX', 300, { min: 1, integer: true }),
    authMax: toNumber('AUTH_RATE_LIMIT_MAX', 20, { min: 1, integer: true }),
    otpSendMax: toNumber('OTP_SEND_RATE_LIMIT_MAX', 10, { min: 1, integer: true }),
    otpVerifyMax: toNumber('OTP_VERIFY_RATE_LIMIT_MAX', 20, { min: 1, integer: true }),
    paymentMax: toNumber('PAYMENT_RATE_LIMIT_MAX', 30, { min: 1, integer: true }),
  },
};

export default config;
