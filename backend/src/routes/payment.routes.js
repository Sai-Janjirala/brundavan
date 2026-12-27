import { Router } from 'express';

import * as paymentController from '../controllers/payment.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { paymentLimiter } from '../middleware/rateLimit.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { verifyPaymentValidator } from '../validators/payment.validator.js';

const router = Router();

router.get('/config', paymentController.getPaymentConfig);
router.post('/webhook', paymentController.handleRazorpayWebhook);
router.post(
  '/verify',
  protect,
  paymentLimiter,
  verifyPaymentValidator,
  validate,
  paymentController.verifyPayment,
);

export default router;
