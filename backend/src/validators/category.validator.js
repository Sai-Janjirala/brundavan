import { body, param } from 'express-validator';

import { IMAGE_URL_PATTERN, toBooleanValue, toNumeric } from './helpers.js';

function nameField({ optional = false } = {}) {
  let chain = body('name');

  if (optional) {
    chain = chain
      .optional()
      .isString()
      .withMessage('Category name must be text.')
      .bail()
      .trim()
      .notEmpty()
      .withMessage('Category name cannot be empty.')
      .bail()
      .isLength({ min: 2, max: 60 })
      .withMessage('Category name must be between 2 and 60 characters.');
  } else {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage('Category name is required.')
      .bail()
      .isString()
      .withMessage('Category name must be text.')
      .bail()
      .trim()
      .isLength({ min: 2, max: 60 })
      .withMessage('Category name must be between 2 and 60 characters.');
  }

  return chain;
}

function sharedFields() {
  return [
    body('description')
      .optional({ values: 'falsy' })
      .isString()
      .withMessage('Description must be text.')
      .bail()
      .trim()
      .isLength({ max: 300 })
      .withMessage('Description cannot exceed 300 characters.'),
    body('order')
      .optional({ values: 'falsy' })
      .customSanitizer(toNumeric)
      .isInt({ min: 0, max: 100000 })
      .withMessage('Display order must be a whole number between 0 and 100000.')
      .toInt(),
    body('isActive')
      .optional({ values: 'falsy' })
      .customSanitizer(toBooleanValue)
      .isBoolean()
      .withMessage('isActive must be true or false.'),
    body('image')
      .optional({ values: 'null' })
      .isObject()
      .withMessage('Image must be an object with url and publicId.'),
    body('image.url')
      .optional({ values: 'falsy' })
      .isString()
      .withMessage('Image URL must be text.')
      .bail()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Image URL cannot exceed 500 characters.')
      .bail()
      .matches(IMAGE_URL_PATTERN)
      .withMessage('Image URL must start with http(s):// or /.'),
    body('image.publicId')
      .optional({ values: 'falsy' })
      .isString()
      .withMessage('Image publicId must be text.')
      .bail()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Image publicId cannot exceed 200 characters.'),
  ];
}

export const createCategoryValidator = [nameField(), ...sharedFields()];

export const updateCategoryValidator = [nameField({ optional: true }), ...sharedFields()];

export const categoryIdValidator = [param('id').isMongoId().withMessage('Invalid category id.')];

export const categorySlugValidator = [
  param('slug')
    .isString()
    .withMessage('Invalid category slug.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Invalid category slug.'),
];
