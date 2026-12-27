import { Router } from 'express';

import * as userController from '../controllers/user.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  addressIdValidator,
  createAddressValidator,
  updateAddressValidator,
} from '../validators/user.validator.js';

const router = Router();

router.use(protect);

router.get('/addresses', userController.listAddresses);
router.post('/addresses', createAddressValidator, validate, userController.addAddress);
router.put(
  '/addresses/:addressId',
  addressIdValidator,
  updateAddressValidator,
  validate,
  userController.updateAddress,
);
router.delete(
  '/addresses/:addressId',
  addressIdValidator,
  validate,
  userController.deleteAddress,
);

export default router;
