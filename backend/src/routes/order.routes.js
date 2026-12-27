import { Router } from 'express';

import * as orderController from '../controllers/order.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { paymentLimiter } from '../middleware/rateLimit.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  cancelOrderValidator,
  createOrderValidator,
  listMyOrdersValidator,
  orderIdValidator,
} from '../validators/order.validator.js';

const router = Router();

router.use(protect);

router.post('/', paymentLimiter, createOrderValidator, validate, orderController.createOrder);
router.get('/', listMyOrdersValidator, validate, orderController.listMyOrders);
router.get('/:id', orderIdValidator, validate, orderController.getMyOrder);
router.post(
  '/:id/cancel',
  orderIdValidator,
  cancelOrderValidator,
  validate,
  orderController.cancelMyOrder,
);

export default router;
