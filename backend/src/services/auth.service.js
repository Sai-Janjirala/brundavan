import config from '../config/env.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { normalizePhone } from '../utils/phone.js';
import { signAuthToken } from '../utils/token.js';
import { verifyGoogleIdToken } from './google.service.js';
import { verifyOtp } from './otp.service.js';
import { serializeUser } from './user.service.js';

const DEFAULT_OTP_NAME = 'Brundavan Customer';

function isAdminEmail(email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return Boolean(normalized) && config.adminEmails.includes(normalized);
}

function applyAdminEmailRole(user, email = user?.email) {
  if (!user || user.role === 'admin' || !isAdminEmail(email)) return false;
  user.role = 'admin';
  return true;
}

function authResult(user) {
  return {
    user: serializeUser(user),
    token: signAuthToken(user),
  };
}

function ensureActive(user) {
  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
  }
}

function duplicateKeyField(error) {
  return Object.keys(error?.keyPattern || error?.keyValue || {})[0] || '';
}

export async function registerWithEmail({ name, email, password, phone }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedPhone = phone ? normalizePhone(String(phone)) : undefined;

  const existingByEmail = await User.findOne({ email: normalizedEmail }).select('_id');
  if (existingByEmail) {
    throw ApiError.conflict('An account with this email already exists. Please sign in instead.');
  }

  if (normalizedPhone) {
    const existingByPhone = await User.findOne({ phone: normalizedPhone }).select('_id');
    if (existingByPhone) {
      throw ApiError.conflict(
        'An account with this phone number already exists. Please sign in instead.',
      );
    }
  }

  try {
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: normalizedPhone || undefined,
      password,
      role: isAdminEmail(normalizedEmail) ? 'admin' : 'customer',
      lastLoginAt: new Date(),
    });
    return authResult(user);
  } catch (error) {
    if (error?.code === 11000) {
      if (duplicateKeyField(error) === 'phone' || normalizedPhone) {
        throw ApiError.conflict(
          'An account with these details already exists. Please sign in instead.',
        );
      }
      throw ApiError.conflict('An account with this email already exists. Please sign in instead.');
    }
    throw error;
  }
}

export async function loginWithEmail({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !user.password) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const matches = await user.comparePassword(password);
  if (!matches) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  ensureActive(user);

  applyAdminEmailRole(user, normalizedEmail);
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  return authResult(user);
}

export async function loginWithGoogle({ idToken }) {
  const profile = await verifyGoogleIdToken(idToken);
  const now = new Date();

  let user = await User.findOne({ googleId: profile.googleId });
  if (user) {
    ensureActive(user);
    applyAdminEmailRole(user, profile.email);
    if (!user.emailVerifiedAt) user.emailVerifiedAt = now;
    if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
    user.lastLoginAt = now;
    await user.save();
    return authResult(user);
  }

  user = await User.findOne({ email: profile.email });
  if (user) {
    ensureActive(user);
    if (user.googleId && user.googleId !== profile.googleId) {
      throw ApiError.conflict('This email is already linked to a different Google account.');
    }
    user.googleId = profile.googleId;
    applyAdminEmailRole(user, profile.email);
    if (!user.emailVerifiedAt) user.emailVerifiedAt = now;
    if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
    user.lastLoginAt = now;
    await user.save();
    return authResult(user);
  }

  try {
    user = await User.create({
      name: profile.name,
      email: profile.email,
      googleId: profile.googleId,
      emailVerifiedAt: now,
      avatarUrl: profile.avatarUrl || '',
      role: isAdminEmail(profile.email) ? 'admin' : 'customer',
      lastLoginAt: now,
    });
    return authResult(user);
  } catch (error) {
    if (error?.code === 11000) {
      throw ApiError.conflict(
        'An account with this email already exists. Please try signing in again.',
      );
    }
    throw error;
  }
}

export async function loginWithPhoneOtp({ phone, otp, name }) {
  const normalizedPhone = normalizePhone(String(phone));
  const { verifiedAt } = await verifyOtp({ phone: normalizedPhone, otp });

  const now = new Date();
  const providedName = typeof name === 'string' ? name.trim() : '';
  const displayName = providedName.length >= 2 ? providedName.slice(0, 80) : DEFAULT_OTP_NAME;

  let user = await User.findOne({ phone: normalizedPhone });
  let created = false;

  if (!user) {
    try {
      user = await User.create({
        name: displayName,
        phone: normalizedPhone,
        phoneVerifiedAt: verifiedAt,
        role: 'customer',
        lastLoginAt: now,
      });
      created = true;
    } catch (error) {
      if (error?.code !== 11000) throw error;
      user = await User.findOne({ phone: normalizedPhone });
      if (!user) {
        throw ApiError.conflict(
          'Could not complete sign-in with this phone number. Please try again.',
        );
      }
    }
  }

  if (!created) {
    ensureActive(user);
    applyAdminEmailRole(user);
    if (!user.phoneVerifiedAt) user.phoneVerifiedAt = verifiedAt;
    user.lastLoginAt = now;
    await user.save();
  }

  return authResult(user);
}
