import { body } from 'express-validator';

import config from '../config/env.js';
import { INDIAN_PHONE_REGEX, normalizePhone } from '../utils/phone.js';

const PHONE_MESSAGE = 'Enter a valid 10-digit Indian mobile number.';
const EMAIL_MESSAGE = 'Enter a valid email address.';
const OTP_LENGTH = config.otp.length;
const OTP_PATTERN = new RegExp(`^\\d{${OTP_LENGTH}}$`);
const OTP_MESSAGE = `Enter the ${OTP_LENGTH}-digit OTP code.`;

function phoneField({ optional = false } = {}) {
  let chain = body('phone');
  if (optional) {
    chain = chain.optional({ values: 'falsy' });
  } else {
    chain = chain.exists({ values: 'falsy' }).withMessage('Phone number is required.').bail();
  }

  return chain
    .customSanitizer((value) =>
      typeof value === 'string' || typeof value === 'number'
        ? normalizePhone(String(value))
        : value,
    )
    .isString()
    .withMessage(PHONE_MESSAGE)
    .bail()
    .matches(INDIAN_PHONE_REGEX)
    .withMessage(PHONE_MESSAGE);
}

function emailField({ optional = false } = {}) {
  let chain = body('email');
  if (optional) {
    chain = chain.optional({ values: 'falsy' });
  } else {
    chain = chain.exists({ values: 'falsy' }).withMessage('Email is required.').bail();
  }

  return chain
    .isString()
    .withMessage(EMAIL_MESSAGE)
    .bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage(EMAIL_MESSAGE)
    .bail()
    .isLength({ max: 254 })
    .withMessage('Email address is too long.');
}

function nameField({ optional = false } = {}) {
  let chain = body('name').customSanitizer((value) =>
    typeof value === 'string' ? value.trim() : value,
  );

  if (optional) {
    chain = chain.optional({ values: 'falsy' });
  } else {
    chain = chain.exists({ values: 'falsy' }).withMessage('Name is required.').bail();
  }

  return chain
    .isString()
    .withMessage('Name must be text.')
    .bail()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.');
}

export const registerValidator = [
  nameField(),
  emailField(),
  body('password')
    .exists({ values: 'falsy' })
    .withMessage('Password is required.')
    .bail()
    .isString()
    .withMessage('Password must be a string.')
    .bail()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters.'),
  phoneField({ optional: true }),
];

export const loginValidator = [
  emailField(),
  body('password')
    .exists({ values: 'falsy' })
    .withMessage('Password is required.')
    .bail()
    .isString()
    .withMessage('Password must be a string.'),
];

export const googleLoginValidator = [
  body('idToken')
    .exists({ values: 'falsy' })
    .withMessage('Google ID token is required.')
    .bail()
    .isString()
    .withMessage('Google ID token must be a string.')
    .bail()
    .trim()
    .isLength({ min: 20, max: 4096 })
    .withMessage('Google ID token is invalid.'),
];

export const otpSendValidator = [phoneField()];

export const otpVerifyValidator = [
  phoneField(),
  body('otp')
    .exists({ values: 'falsy' })
    .withMessage('OTP is required.')
    .bail()
    .customSanitizer((value) =>
      typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : value,
    )
    .isString()
    .withMessage(OTP_MESSAGE)
    .bail()
    .matches(OTP_PATTERN)
    .withMessage(OTP_MESSAGE),
  nameField({ optional: true }),
];
