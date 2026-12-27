import { body, param, query } from 'express-validator';

import config from '../config/env.js';
import { INVENTORY_LOG_TYPES } from '../models/InventoryLog.js';
import { PRODUCT_IMAGE_LIMIT } from '../models/Product.js';
import {
  HEX_COLOR_PATTERN,
  IMAGE_URL_PATTERN,
  isValidDateValue,
  toBooleanValue,
  toNumeric,
} from './helpers.js';

const SORTS = ['newest', 'price_asc', 'price_desc', 'popular', 'discount'];
const ADMIN_SORTS = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'stock_asc',
  'stock_desc',
  'sold_desc',
  'name_asc',
];

const pageQuery = [
  query('page')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 1 })
    .withMessage('Page must be a positive whole number.')
    .toInt(),
];

const limitQuery = (maxLimit) =>
  query('limit')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 1, max: maxLimit })
    .withMessage(`Limit must be a whole number between 1 and ${maxLimit}.`)
    .toInt();

const queryBoolean = (field) =>
  query(field)
    .optional({ values: 'falsy' })
    .customSanitizer(toBooleanValue)
    .isBoolean()
    .withMessage(`${field} must be true or false.`);

const bodyBoolean = (field) =>
  body(field)
    .optional()
    .customSanitizer(toBooleanValue)
    .isBoolean()
    .withMessage(`${field} must be true or false.`);

const requiredMoney = (field, label) =>
  body(field)
    .exists({ values: 'null' })
    .withMessage(`${label} is required.`)
    .bail()
    .customSanitizer(toNumeric)
    .isFloat({ min: 0, max: 10000000 })
    .withMessage(`${label} must be a non-negative amount up to 1,00,00,000.`);

const optionalMoney = (field, label) =>
  body(field)
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isFloat({ min: 0, max: 10000000 })
    .withMessage(`${label} must be a non-negative amount up to 1,00,00,000.`);

const discountPercentField = () =>
  body('discountPercent')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 0, max: 100 })
    .withMessage('Discount percent must be a whole number between 0 and 100.');

const requiredText = (field, label, min, max) =>
  body(field)
    .exists({ values: 'falsy' })
    .withMessage(`${label} is required.`)
    .bail()
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ min, max })
    .withMessage(`${label} must be between ${min} and ${max} characters.`);

const optionalText = (field, label, max, { allowEmpty = true } = {}) => {
  let chain = body(field).optional();
  if (allowEmpty) chain = chain.optional({ values: 'falsy' });
  return chain
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${label} cannot exceed ${max} characters.`);
};

const colorField = ({ optional = false } = {}) => {
  let chain = body('color');
  if (optional) {
    chain = chain.optional();
  } else {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage('Color is required.')
      .bail();
  }

  return chain
    .isObject()
    .withMessage('Color must be an object with name and optional hex.')
    .bail()
    .custom(
      (value) =>
        typeof value.name === 'string' &&
        value.name.trim().length > 0 &&
        value.name.trim().length <= 40,
    )
    .withMessage('Color name is required and cannot exceed 40 characters.')
    .bail()
    .custom(
      (value) =>
        value.hex === undefined ||
        value.hex === '' ||
        (typeof value.hex === 'string' && HEX_COLOR_PATTERN.test(value.hex.trim())),
    )
    .withMessage('Color hex must be a valid 6-digit hex code like #AABBCC.');
};

const blousePieceField = () =>
  body('blousePiece')
    .optional()
    .isObject()
    .withMessage('Blouse piece details must be an object.')
    .bail()
    .custom((value) => value.included === undefined || typeof value.included === 'boolean')
    .withMessage('blousePiece.included must be true or false.')
    .bail()
    .custom(
      (value) =>
        value.details === undefined ||
        (typeof value.details === 'string' && value.details.trim().length <= 160),
    )
    .withMessage('Blouse piece details cannot exceed 160 characters.');

const imagesField = ({ optional = false } = {}) => {
  let chain = body('images');
  if (optional) {
    chain = chain.optional();
  } else {
    chain = chain
      .exists({ values: 'null' })
      .withMessage('At least one product image is required.')
      .bail();
  }

  return chain
    .isArray()
    .withMessage('Product images must be an array.')
    .bail()
    .custom((images) => images.length >= 1 && images.length <= PRODUCT_IMAGE_LIMIT)
    .withMessage(`Provide between 1 and ${PRODUCT_IMAGE_LIMIT} product images.`)
    .bail()
    .custom((images) =>
      images.every(
        (image) =>
          image &&
          typeof image === 'object' &&
          !Array.isArray(image) &&
          typeof image.url === 'string' &&
          IMAGE_URL_PATTERN.test(image.url.trim()),
      ),
    )
    .withMessage('Each image must include a valid URL starting with http(s):// or /.')
    .bail()
    .custom((images) =>
      images.every(
        (image) =>
          image.url.trim().length <= 500 &&
          (image.publicId === undefined ||
            (typeof image.publicId === 'string' && image.publicId.trim().length <= 200)),
      ),
    )
    .withMessage(
      'Image URL cannot exceed 500 characters and publicId cannot exceed 200 characters.',
    )
    .bail()
    .custom((images) =>
      images.every(
        (image) =>
          image.alt === undefined ||
          (typeof image.alt === 'string' && image.alt.trim().length <= 140),
      ),
    )
    .withMessage('Image alt text cannot exceed 140 characters.')
    .bail()
    .custom((images) =>
      images.every((image) => image.isCover === undefined || typeof image.isCover === 'boolean'),
    )
    .withMessage('Image isCover must be true or false.');
};

const optionalInt = (field, message, { min = 0, max = 1000000 } = {}) =>
  body(field)
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min, max })
    .withMessage(message)
    .toInt();

const tagsField = () =>
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array.')
    .bail()
    .custom((tags) => tags.length <= 30)
    .withMessage('A product can have at most 30 tags.')
    .bail()
    .custom((tags) =>
      tags.every(
        (tag) => typeof tag === 'string' && tag.trim().length > 0 && tag.trim().length <= 30,
      ),
    )
    .withMessage('Each tag must be a non-empty string of at most 30 characters.');

const saleDateField = (field, label) =>
  body(field)
    .optional({ values: 'null' })
    .custom((value) => value === '' || isValidDateValue(value))
    .withMessage(`${label} must be a valid date.`)
    .bail()
    .customSanitizer((value) => {
      if (value === '' || value === null || value === undefined) return null;
      return value instanceof Date ? value : new Date(value);
    });

const skuField = (optional) => {
  let chain = body('sku');
  if (optional) {
    chain = chain.optional({ values: 'falsy' });
  } else {
    chain = chain.optional({ values: 'falsy' });
  }
  return chain
    .isString()
    .withMessage('SKU must be text.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 40 })
    .withMessage('SKU must be between 2 and 40 characters.');
};

export const listProductsValidator = [
  ...pageQuery,
  limitQuery(48),
  query('sort').optional({ values: 'falsy' }).isIn(SORTS).withMessage('Invalid sort option.'),
  query('search')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Search term must be text.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search term cannot exceed 100 characters.'),
  query('category')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid category filter.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Invalid category filter.'),
  query('fabric')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid fabric filter.')
    .bail()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Invalid fabric filter.'),
  query('color')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid color filter.')
    .bail()
    .trim()
    .isLength({ max: 40 })
    .withMessage('Invalid color filter.'),
  queryBoolean('featured'),
  queryBoolean('inStock'),
  query('minPrice')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isFloat({ min: 0 })
    .withMessage('Minimum price must be a non-negative number.')
    .toFloat(),
  query('maxPrice')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isFloat({ min: 0 })
    .withMessage('Maximum price must be a non-negative number.')
    .toFloat(),
];

export const adminListProductsValidator = [
  ...pageQuery,
  limitQuery(100),
  query('sort').optional({ values: 'falsy' }).isIn(ADMIN_SORTS).withMessage('Invalid sort option.'),
  query('search')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Search term must be text.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search term cannot exceed 100 characters.'),
  query('category')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid category filter.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Invalid category filter.'),
  queryBoolean('isActive'),
  queryBoolean('isFeatured'),
  queryBoolean('lowStock'),
  queryBoolean('outOfStock'),
];

export const createProductValidator = [
  requiredText('name', 'Product name', 3, 120),
  requiredText('description', 'Product description', 1, 5000),
  body('category')
    .exists({ values: 'falsy' })
    .withMessage('Category is required.')
    .bail()
    .isString()
    .withMessage('Category must be a valid category id.')
    .bail()
    .trim()
    .isMongoId()
    .withMessage('Category must be a valid category id.'),
  skuField(true),
  requiredMoney('mrp', 'MRP'),
  optionalMoney('sellingPrice', 'Selling price'),
  discountPercentField(),
  requiredText('fabric', 'Fabric', 1, 60),
  colorField(),
  blousePieceField(),
  optionalText('length', 'Length', 60),
  optionalText('washCare', 'Wash care', 160),
  optionalText('occasion', 'Occasion', 80),
  imagesField(),
  optionalInt('stock', 'Stock must be a whole number between 0 and 10,00,000.', {
    min: 0,
    max: 1000000,
  }),
  optionalInt(
    'lowStockThreshold',
    'Low stock threshold must be a whole number between 0 and 1,00,000.',
    { min: 0, max: 100000 },
  ),
  bodyBoolean('isFeatured'),
  bodyBoolean('isActive'),
  tagsField(),
  saleDateField('saleStart', 'Sale start date'),
  saleDateField('saleEnd', 'Sale end date'),
];

export const updateProductValidator = [
  body('name')
    .optional()
    .isString()
    .withMessage('Product name must be text.')
    .bail()
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Product name must be between 3 and 120 characters.'),
  body('description')
    .optional()
    .isString()
    .withMessage('Product description must be text.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage('Product description must be between 1 and 5000 characters.'),
  body('category')
    .optional()
    .isString()
    .withMessage('Category must be a valid category id.')
    .bail()
    .trim()
    .isMongoId()
    .withMessage('Category must be a valid category id.'),
  skuField(true),
  optionalMoney('mrp', 'MRP'),
  optionalMoney('sellingPrice', 'Selling price'),
  discountPercentField(),
  optionalText('fabric', 'Fabric', 60, { allowEmpty: false }),
  colorField({ optional: true }),
  blousePieceField(),
  optionalText('length', 'Length', 60),
  optionalText('washCare', 'Wash care', 160),
  optionalText('occasion', 'Occasion', 80),
  imagesField({ optional: true }),
  optionalInt(
    'lowStockThreshold',
    'Low stock threshold must be a whole number between 0 and 1,00,000.',
    { min: 0, max: 100000 },
  ),
  bodyBoolean('isFeatured'),
  bodyBoolean('isActive'),
  tagsField(),
  saleDateField('saleStart', 'Sale start date'),
  saleDateField('saleEnd', 'Sale end date'),
];

export const productIdValidator = [param('id').isMongoId().withMessage('Invalid product id.')];

export const productIdentifierValidator = [
  param('slug')
    .isString()
    .withMessage('Invalid product identifier.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage('Invalid product identifier.'),
];

export const adjustStockValidator = [
  param('id').isMongoId().withMessage('Invalid product id.'),
  body('action')
    .exists({ values: 'falsy' })
    .withMessage('Stock action is required.')
    .bail()
    .isString()
    .withMessage('Stock action must be text.')
    .bail()
    .trim()
    .isIn(['restock', 'adjust', 'set'])
    .withMessage("Action must be one of: 'restock', 'adjust', or 'set'."),
  body('quantity')
    .exists({ values: 'null' })
    .withMessage('Quantity is required.')
    .bail()
    .customSanitizer(toNumeric)
    .isInt({ min: -1000000, max: 1000000 })
    .withMessage('Quantity must be a whole number.')
    .toInt(),
  body('note')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Note must be text.')
    .bail()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Note cannot exceed 300 characters.'),
];

export const inventoryLogsQueryValidator = [
  ...pageQuery,
  limitQuery(100),
  query('product')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid product filter.')
    .bail()
    .trim()
    .isMongoId()
    .withMessage('Invalid product filter.'),
  query('type')
    .optional({ values: 'falsy' })
    .isIn(INVENTORY_LOG_TYPES)
    .withMessage('Invalid inventory log type.'),
];

export const statsQueryValidator = [
  query('days')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 1, max: 90 })
    .withMessage('days must be a whole number between 1 and 90.')
    .toInt(),
];
