import { body, param, query } from 'express-validator';

import { toBooleanValue, toNumeric } from './helpers.js';

const PINCODE_PATTERN = /^[1-8]\d{5}$/;
const AWB_PATTERN = /^[A-Za-z0-9-]{4,40}$/;

const sanitizePincode = (value) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).replace(/[\s-]/g, '')
    : value;

const sanitizeCourierList = (value) => {
  if (Array.isArray(value)) return value.join(',');
  return typeof value === 'string' ? value.trim() : value;
};

const sanitizeCourierId = (value) => {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
};

const toOptionalNumeric = (value) => {
  if (typeof value === 'string' && value.trim() === '') return null;
  return toNumeric(value);
};

const weightValidator = (source, field) =>
  source(field)
    .optional({ values: 'null' })
    .customSanitizer(toOptionalNumeric)
    .isInt({ min: 1, max: 50000 })
    .withMessage('Weight must be a whole number between 1 and 50,000 grams.')
    .toInt();

const dimensionValidator = (source, field, label) =>
  source(field)
    .optional({ values: 'null' })
    .customSanitizer(toOptionalNumeric)
    .isFloat({ min: 0.1, max: 200 })
    .withMessage(`${label} must be a number between 0.1 and 200 cm.`)
    .toFloat();

export const serviceabilityValidator = [
  query('pincode')
    .exists({ values: 'falsy' })
    .withMessage('Pincode is required.')
    .bail()
    .customSanitizer(sanitizePincode)
    .isString()
    .withMessage('Enter a valid 6-digit Indian pincode.')
    .bail()
    .matches(PINCODE_PATTERN)
    .withMessage('Enter a valid 6-digit Indian pincode.'),
  weightValidator(query, 'weightGrams'),
  dimensionValidator(query, 'lengthCm', 'Length'),
  dimensionValidator(query, 'widthCm', 'Width'),
  dimensionValidator(query, 'heightCm', 'Height'),
  query('paymentMethod')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Payment method must be either prepaid or cod.')
    .bail()
    .trim()
    .toLowerCase()
    .isIn(['prepaid', 'cod'])
    .withMessage('Payment method must be either prepaid or cod.'),
  query('orderAmount')
    .optional({ values: 'null' })
    .customSanitizer(toOptionalNumeric)
    .isFloat({ min: 0, max: 10000000 })
    .withMessage('Order amount must be between 0 and 1,00,00,000.')
    .toFloat(),
  query('excludeCouriers')
    .optional({ values: 'falsy' })
    .customSanitizer(sanitizeCourierList)
    .isString()
    .withMessage('excludeCouriers must be a comma-separated list of courier names or slugs.')
    .bail()
    .isLength({ max: 500 })
    .withMessage('excludeCouriers cannot exceed 500 characters.'),
  query('courierId')
    .optional({ values: 'falsy' })
    .customSanitizer(sanitizeCourierId)
    .isString()
    .withMessage('Courier id must be text.')
    .bail()
    .isLength({ min: 1, max: 40 })
    .withMessage('Courier id must be between 1 and 40 characters.'),
];

export const createShipmentValidator = [
  body('courierId')
    .optional({ values: 'null' })
    .customSanitizer(sanitizeCourierId)
    .isString()
    .withMessage('Courier id must be text.')
    .bail()
    .isLength({ min: 1, max: 40 })
    .withMessage('Courier id must be between 1 and 40 characters.'),
  body('excludeCouriers')
    .optional({ values: 'falsy' })
    .customSanitizer(sanitizeCourierList)
    .isString()
    .withMessage('excludeCouriers must be a comma-separated list of courier names or slugs.')
    .bail()
    .isLength({ max: 500 })
    .withMessage('excludeCouriers cannot exceed 500 characters.'),
  body('allowBlockedCourier')
    .optional()
    .customSanitizer(toBooleanValue)
    .isBoolean()
    .withMessage('allowBlockedCourier must be true or false.')
    .toBoolean(),
  body('dryRun')
    .optional()
    .customSanitizer(toBooleanValue)
    .isBoolean()
    .withMessage('dryRun must be true or false.')
    .toBoolean(),
  weightValidator(body, 'weightGrams'),
  dimensionValidator(body, 'lengthCm', 'Length'),
  dimensionValidator(body, 'widthCm', 'Width'),
  dimensionValidator(body, 'heightCm', 'Height'),
];

export const awbValidator = [
  param('awb')
    .isString()
    .withMessage('AWB number is required.')
    .bail()
    .trim()
    .matches(AWB_PATTERN)
    .withMessage('Enter a valid AWB tracking number.'),
];
