import { Router } from 'express';

import * as shippingController from '../controllers/shipping.controller.js';
import validate from '../middleware/validate.middleware.js';
import {
  awbValidator,
  serviceabilityValidator,
} from '../validators/shipping.validator.js';

const router = Router();

router.get(
  '/serviceability',
  serviceabilityValidator,
  validate,
  shippingController.getServiceability,
);
router.get('/rates', serviceabilityValidator, validate, shippingController.getServiceability);
router.get('/track/:awb', awbValidator, validate, shippingController.trackShipment);
router.post('/webhook/nimbuspost', shippingController.handleNimbusPostWebhook);

export default router;
