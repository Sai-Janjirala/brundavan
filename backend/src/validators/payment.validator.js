import { body } from 'express-validator';

export const verifyPaymentValidator = [
  body('orderId')
    .exists({ values: 'falsy' })
    .withMessage('Order id is required.')
    .bail()
    .isString()
    .withMessage('Order id must be text.')
    .bail()
    .trim()
    .isMongoId()
    .withMessage('Invalid order id.'),
  body('razorpayOrderId')
    .exists({ values: 'falsy' })
    .withMessage('Razorpay order id is required.')
    .bail()
    .isString()
    .withMessage('Razorpay order id must be text.')
    .bail()
    .trim()
    .isLength({ min: 5, max: 100 })
    .withMessage('Invalid Razorpay order id.'),
  body('razorpayPaymentId')
    .exists({ values: 'falsy' })
    .withMessage('Razorpay payment id is required.')
    .bail()
    .isString()
    .withMessage('Razorpay payment id must be text.')
    .bail()
    .trim()
    .isLength({ min: 5, max: 100 })
    .withMessage('Invalid Razorpay payment id.'),
  body('razorpaySignature')
    .exists({ values: 'falsy' })
    .withMessage('Razorpay signature is required.')
    .bail()
    .isString()
    .withMessage('Razorpay signature must be text.')
    .bail()
    .trim()
    .isLength({ min: 16, max: 256 })
    .withMessage('Invalid Razorpay signature.'),
];
