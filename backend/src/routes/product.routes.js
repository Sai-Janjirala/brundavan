import { Router } from 'express';

import * as productController from '../controllers/product.controller.js';
import validate from '../middleware/validate.middleware.js';
import {
  listProductsValidator,
  productIdentifierValidator,
} from '../validators/product.validator.js';

const router = Router();

router.get('/', listProductsValidator, validate, productController.listPublicProducts);
router.get('/:slug', productIdentifierValidator, validate, productController.getPublicProduct);

export default router;
