import { body, param } from 'express-validator';

import { INDIAN_PHONE_REGEX, normalizePhone } from '../utils/phone.js';
import { toBooleanValue } from './helpers.js';

const PINCODE_PATTERN = /^[1-8]\d{5}$/;

const trimField = (field) => body(`addresses.${field}`);

function textField(field, label, { optional = false, valuesFalsy = false, min = 1, max = 150 } = {}) {
  let chain = body(field);
  if (optional) {
    chain = valuesFalsy
      ? chain.optional({ values: 'falsy' })
      : chain.optional();
  } else {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage(`${label} is required.`)
      .bail();
  }

  chain = chain
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim();

  if (min > 0) {
    chain = chain
      .isLength({ min, max })
      .withMessage(`${label} must be between ${min} and ${max} characters.`);
  } else {
    chain = chain
      .isLength({ max })
      .withMessage(`${label} cannot exceed ${max} characters.`);
  }
  return chain;
}

const phoneField = (optional) => {
  let chain = body('phone');
  if (optional) {
    chain = chain.optional();
  } else {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage('Phone number is required.')
      .bail();
  }

  return chain
    .customSanitizer((value) =>
      typeof value === 'string' || typeof value === 'number'
        ? normalizePhone(String(value))
        : value,
    )
    .isString()
    .withMessage('Enter a valid 10-digit Indian mobile number.')
    .bail()
    .matches(INDIAN_PHONE_REGEX)
    .withMessage('Enter a valid 10-digit Indian mobile number.');
};

const pincodeField = (optional) => {
  let chain = body('pincode');
  if (optional) {
    chain = chain.optional();
  } else {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage('Pincode is required.')
      .bail();
  }

  return chain
    .customSanitizer((value) =>
      typeof value === 'string' || typeof value === 'number'
        ? String(value).replace(/[\s-]/g, '')
        : value,
    )
    .isString()
    .withMessage('Enter a valid 6-digit Indian pincode.')
    .bail()
    .matches(PINCODE_PATTERN)
    .withMessage('Enter a valid 6-digit Indian pincode.');
};

const isDefaultField = () =>
  body('isDefault')
    .optional({ values: 'falsy' })
    .customSanitizer(toBooleanValue)
    .isBoolean()
    .withMessage('isDefault must be true or false.');

export const createAddressValidator = [
  textField('label', 'Address label', { optional: true, valuesFalsy: true, min: 0, max: 30 }),
  textField('fullName', 'Full name', { min: 2, max: 80 }),
  phoneField(false),
  textField('line1', 'Address line 1', { min: 1, max: 150 }),
  textField('line2', 'Address line 2', { optional: true, valuesFalsy: true, min: 0, max: 150 }),
  textField('landmark', 'Landmark', { optional: true, valuesFalsy: true, min: 0, max: 100 }),
  textField('city', 'City', { min: 1, max: 60 }),
  textField('state', 'State', { min: 1, max: 60 }),
  pincodeField(false),
  isDefaultField(),
];

export const updateAddressValidator = [
  textField('label', 'Address label', { optional: true, min: 0, max: 30 }),
  textField('fullName', 'Full name', { optional: true, min: 2, max: 80 }),
  phoneField(true),
  textField('line1', 'Address line 1', { optional: true, min: 1, max: 150 }),
  textField('line2', 'Address line 2', { optional: true, valuesFalsy: true, min: 0, max: 150 }),
  textField('landmark', 'Landmark', { optional: true, valuesFalsy: true, min: 0, max: 100 }),
  textField('city', 'City', { optional: true, min: 1, max: 60 }),
  textField('state', 'State', { optional: true, min: 1, max: 60 }),
  pincodeField(true),
  isDefaultField(),
];

export const addressIdValidator = [
  param('addressId').isMongoId().withMessage('Invalid address id.'),
];

export { trimField };
