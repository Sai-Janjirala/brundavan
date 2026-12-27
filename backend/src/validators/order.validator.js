import { body, param, query } from 'express-validator';

import config from '../config/env.js';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '../models/Order.js';
import { INDIAN_PHONE_REGEX, normalizePhone } from '../utils/phone.js';
import { isValidDateValue, toBooleanValue, toNumeric } from './helpers.js';

const PINCODE_PATTERN = /^[1-8]\d{5}$/;
const MONGO_ID_PATTERN = /^[a-f\d]{24}$/i;

const pageQuery = (maxLimit) => [
  query('page')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 1 })
    .withMessage('Page must be a positive whole number.')
    .toInt(),
  query('limit')
    .optional({ values: 'falsy' })
    .customSanitizer(toNumeric)
    .isInt({ min: 1, max: maxLimit })
    .withMessage(`Limit must be a whole number between 1 and ${maxLimit}.`)
    .toInt(),
];

const requiredAddressText = (field, label, min = 1, max = 150) =>
  body(`shippingAddress.${field}`)
    .exists({ values: 'falsy' })
    .withMessage(`${label} is required.`)
    .bail()
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ min, max })
    .withMessage(`${label} must be between ${min} and ${max} characters.`);

const optionalAddressText = (field, label, max) =>
  body(`shippingAddress.${field}`)
    .optional({ values: 'falsy' })
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${label} cannot exceed ${max} characters.`);

const shippingAddressValidators = [
  body('shippingAddress')
    .exists({ values: 'null' })
    .withMessage('Shipping address is required.')
    .bail()
    .isObject()
    .withMessage('Shipping address must be an object.'),
  requiredAddressText('fullName', 'Full name', 2, 80),
  body('shippingAddress.phone')
    .exists({ values: 'falsy' })
    .withMessage('Phone number is required.')
    .bail()
    .customSanitizer((value) =>
      typeof value === 'string' || typeof value === 'number'
        ? normalizePhone(String(value))
        : value,
    )
    .isString()
    .withMessage('Enter a valid 10-digit Indian mobile number.')
    .bail()
    .matches(INDIAN_PHONE_REGEX)
    .withMessage('Enter a valid 10-digit Indian mobile number.'),
  requiredAddressText('line1', 'Address line 1', 1, 150),
  optionalAddressText('line2', 'Address line 2', 150),
  optionalAddressText('landmark', 'Landmark', 100),
  requiredAddressText('city', 'City', 1, 60),
  requiredAddressText('state', 'State', 1, 60),
  body('shippingAddress.pincode')
    .exists({ values: 'falsy' })
    .withMessage('Pincode is required.')
    .bail()
    .customSanitizer((value) =>
      typeof value === 'string' || typeof value === 'number'
        ? String(value).replace(/[\s-]/g, '')
        : value,
    )
    .isString()
    .withMessage('Enter a valid 6-digit Indian pincode.')
    .bail()
    .matches(PINCODE_PATTERN)
    .withMessage('Enter a valid 6-digit Indian pincode.'),
];

export const createOrderValidator = [
  ...shippingAddressValidators,
  body('items')
    .exists({ values: 'null' })
    .withMessage('Order items are required.')
    .bail()
    .isArray()
    .withMessage('Order items must be an array.')
    .bail()
    .custom((items) => items.length >= 1 && items.length <= 50)
    .withMessage('Order must contain between 1 and 50 items.')
    .bail()
    .custom((items) =>
      items.every(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.product === 'string' &&
          MONGO_ID_PATTERN.test(item.product.trim()),
      ),
    )
    .withMessage('Each item must include a valid product id.')
    .bail()
    .custom((items) =>
      items.every((item) => {
        const quantity =
          typeof item.quantity === 'number'
            ? item.quantity
            : typeof item.quantity === 'string' && item.quantity.trim() !== ''
              ? Number(item.quantity)
              : Number.NaN;
        return (
          Number.isInteger(quantity) &&
          quantity >= 1 &&
          quantity <= config.store.maxQtyPerItem
        );
      }),
    )
    .withMessage(
      `Each item quantity must be a whole number between 1 and ${config.store.maxQtyPerItem}.`,
    )
    .bail()
    .customSanitizer((items) =>
      items.map((item) => ({
        product: item.product.trim(),
        quantity: typeof item.quantity === 'number' ? item.quantity : Number(item.quantity),
      })),
    ),
  body('paymentMethod')
    .exists({ values: 'falsy' })
    .withMessage('Payment method is required.')
    .bail()
    .customSanitizer((value) => {
      if (typeof value !== 'string') return value;
      const normalized = value.trim().toLowerCase();
      if (normalized === 'razorpay') return 'Razorpay';
      if (normalized === 'cod') return 'COD';
      return value;
    })
    .isString()
    .withMessage('Payment method must be either Razorpay or COD.')
    .bail()
    .isIn(PAYMENT_METHODS)
    .withMessage('Payment method must be either Razorpay or COD.'),
  body('customerNote')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Customer note must be text.')
    .bail()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Customer note cannot exceed 300 characters.'),
  body('idempotencyKey')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Idempotency key must be text.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Idempotency key cannot exceed 100 characters.'),
];

export const listMyOrdersValidator = [
  ...pageQuery(50),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(ORDER_STATUSES)
    .withMessage('Invalid order status filter.'),
];

export const adminListOrdersValidator = [
  ...pageQuery(100),
  query('status')
    .optional({ values: 'falsy' })
    .isIn(ORDER_STATUSES)
    .withMessage('Invalid order status filter.'),
  query('paymentStatus')
    .optional({ values: 'falsy' })
    .isIn(PAYMENT_STATUSES)
    .withMessage('Invalid payment status filter.'),
  query('paymentMethod')
    .optional({ values: 'falsy' })
    .isIn(PAYMENT_METHODS)
    .withMessage('Invalid payment method filter.'),
  query('search')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Search term must be text.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search term cannot exceed 100 characters.'),
  query('dateFrom')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('dateFrom must be a valid date.')
    .bail()
    .trim()
    .custom(isValidDateValue)
    .withMessage('dateFrom must be a valid date.'),
  query('dateTo')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('dateTo must be a valid date.')
    .bail()
    .trim()
    .custom(isValidDateValue)
    .withMessage('dateTo must be a valid date.'),
  query('sort')
    .optional({ values: 'falsy' })
    .isIn(['newest', 'oldest', 'total_desc', 'total_asc'])
    .withMessage('Invalid sort option.'),
];

export const orderIdValidator = [param('id').isMongoId().withMessage('Invalid order id.')];

export const cancelOrderValidator = [
  body('reason')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Reason must be text.')
    .bail()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Reason cannot exceed 300 characters.'),
];

export const updateOrderStatusValidator = [
  body('status')
    .exists({ values: 'falsy' })
    .withMessage('Order status is required.')
    .bail()
    .isString()
    .withMessage('Order status must be text.')
    .bail()
    .trim()
    .isIn(ORDER_STATUSES)
    .withMessage(`Status must be one of: ${ORDER_STATUSES.join(', ')}.`),
  body('note')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Note must be text.')
    .bail()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Note cannot exceed 300 characters.'),
  body('tracking')
    .optional({ values: 'null' })
    .isObject()
    .withMessage('Tracking details must be an object.'),
  body('tracking.courier')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Courier name must be text.')
    .bail()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Courier name cannot exceed 80 characters.'),
  body('tracking.trackingNumber')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Tracking number must be text.')
    .bail()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Tracking number cannot exceed 80 characters.'),
  body('tracking.trackingUrl')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Tracking URL must be text.')
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Tracking URL cannot exceed 500 characters.')
    .bail()
    .matches(/^https?:\/\/\S+$/i)
    .withMessage('Tracking URL must start with http:// or https://.'),
];

export { toBooleanValue };
