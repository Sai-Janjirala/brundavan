import crypto from 'node:crypto';

import config from '../config/env.js';
import OtpToken, { OtpSendEvent } from '../models/OtpToken.js';
import { getOtpProvider } from '../providers/otp/index.js';
import ApiError from '../utils/ApiError.js';

export const OTP_PURPOSE = 'login';

const SEND_EVENT_RETENTION_BUFFER_SECONDS = 3600;

export function generateOtp(length = config.otp.length) {
  let otp = '';
  for (let index = 0; index < length; index += 1) {
    otp += crypto.randomInt(0, 10);
  }
  return otp;
}

export function hashOtp({ phone, purpose = OTP_PURPOSE, code }) {
  return crypto
    .createHmac('sha256', config.otp.hashSecret)
    .update(`${phone}:${purpose}:${code}`)
    .digest('hex');
}

function safeEqualHex(leftHex, rightHex) {
  if (typeof leftHex !== 'string' || typeof rightHex !== 'string') return false;

  const left = Buffer.from(leftHex, 'hex');
  const right = Buffer.from(rightHex, 'hex');
  if (left.length === 0 || left.length !== right.length) return false;

  return crypto.timingSafeEqual(left, right);
}

function assertOtpEnabled() {
  if (!config.otp.enabled) {
    throw ApiError.serviceUnavailable(
      'Phone OTP sign-in is not enabled. Please sign in with email or Google instead.',
    );
  }
}

export async function sendOtp({ phone, requestIp = '' }) {
  assertOtpEnabled();
  const now = new Date();
  const cooldownMs = config.otp.resendCooldownSeconds * 1000;
  const windowMinutes = config.otp.sendWindowMinutes;
  const windowStart = new Date(now.getTime() - windowMinutes * 60 * 1000);
  const ip = String(requestIp || '').slice(0, 64);

  const [latestEvent, recentSendCount] = await Promise.all([
    OtpSendEvent.findOne({ phone }).sort({ createdAt: -1 }).lean(),
    OtpSendEvent.countDocuments({ phone, createdAt: { $gte: windowStart } }),
  ]);

  if (latestEvent) {
    const elapsedMs = now.getTime() - new Date(latestEvent.createdAt).getTime();
    if (elapsedMs < cooldownMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
      throw ApiError.tooManyRequests(
        `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
      );
    }
  }

  if (recentSendCount >= config.otp.maxSendsPerWindow) {
    throw ApiError.tooManyRequests(
      `Too many OTP requests for this number. Please try again after ${windowMinutes} minutes.`,
    );
  }

  const otp = generateOtp();
  const codeHash = hashOtp({ phone, purpose: OTP_PURPOSE, code: otp });
  const ttlMs = config.otp.ttlMinutes * 60 * 1000;
  const expiresAt = new Date(now.getTime() + ttlMs);
  const eventExpiresAt = new Date(
    now.getTime() + (windowMinutes * 60 + SEND_EVENT_RETENTION_BUFFER_SECONDS) * 1000,
  );

  const event = await OtpSendEvent.create({ phone, requestIp: ip, expiresAt: eventExpiresAt });

  let token;
  try {
    await OtpToken.updateMany(
      { phone, purpose: OTP_PURPOSE, consumedAt: null },
      { $set: { consumedAt: now } },
    );

    token = await OtpToken.create({
      phone,
      purpose: OTP_PURPOSE,
      codeHash,
      expiresAt,
      provider: config.otp.provider,
      requestIp: ip,
    });

    const provider = getOtpProvider();
    await provider.sendOtp({
      phone,
      otp,
      ttlMinutes: config.otp.ttlMinutes,
      senderName: config.otp.senderName,
    });
  } catch (error) {
    await Promise.all([
      OtpSendEvent.deleteOne({ _id: event._id }),
      token ? OtpToken.deleteOne({ _id: token._id }) : Promise.resolve(),
    ]);
    throw error;
  }

  return {
    phone,
    expiresInSeconds: Math.floor(ttlMs / 1000),
    resendAfterSeconds: config.otp.resendCooldownSeconds,
    ...(config.otp.devMode ? { devOtp: otp } : {}),
  };
}

export async function verifyOtp({ phone, otp, purpose = OTP_PURPOSE }) {
  assertOtpEnabled();
  const now = new Date();
  const token = await OtpToken.findOne({
    phone,
    purpose,
    consumedAt: null,
    expiresAt: { $gt: now },
  })
    .sort({ createdAt: -1 })
    .select('+codeHash');

  if (!token) {
    throw ApiError.badRequest('OTP has expired or is invalid. Please request a new one.');
  }

  if ((token.attempts || 0) >= config.otp.maxVerifyAttempts) {
    await OtpToken.updateOne(
      { _id: token._id, consumedAt: null },
      { $set: { consumedAt: now } },
    );
    throw ApiError.tooManyRequests(
      'Too many incorrect OTP attempts. Please request a new OTP.',
    );
  }

  const submittedHash = hashOtp({ phone, purpose, code: otp });

  if (!safeEqualHex(token.codeHash, submittedHash)) {
    const nextAttempts = (token.attempts || 0) + 1;
    const locked = nextAttempts >= config.otp.maxVerifyAttempts;

    await OtpToken.updateOne(
      { _id: token._id, consumedAt: null },
      locked
        ? { $inc: { attempts: 1 }, $set: { consumedAt: now } }
        : { $inc: { attempts: 1 } },
    );

    if (locked) {
      throw ApiError.tooManyRequests(
        'Too many incorrect OTP attempts. Please request a new OTP.',
      );
    }

    throw ApiError.badRequest('Incorrect OTP. Please check the code and try again.');
  }

  const consumed = await OtpToken.findOneAndUpdate(
    { _id: token._id, consumedAt: null, expiresAt: { $gt: now } },
    { $set: { consumedAt: now } },
    { returnDocument: 'after' },
  );

  if (!consumed) {
    throw ApiError.badRequest(
      'OTP has already been used or has expired. Please request a new one.',
    );
  }

  await OtpToken.updateMany(
    { phone, purpose, consumedAt: null, _id: { $ne: token._id } },
    { $set: { consumedAt: now } },
  );

  return {
    phone,
    verifiedAt: consumed.consumedAt || now,
    tokenId: consumed._id,
  };
}
