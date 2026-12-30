import { Router } from 'express';

import * as adminController from '../controllers/admin.controller.js';
import * as categoryController from '../controllers/category.controller.js';
import * as orderController from '../controllers/order.controller.js';
import * as productController from '../controllers/product.controller.js';
import * as shippingController from '../controllers/shipping.controller.js';
import * as uploadController from '../controllers/upload.controller.js';
import * as userController from '../controllers/user.controller.js';
import { isAdmin } from '../middleware/admin.middleware.js';
import { protect } from '../middleware/auth.middleware.js';
import { uploadSingleImage } from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  categoryIdValidator,
  createCategoryValidator,
  updateCategoryValidator,
} from '../validators/category.validator.js';
import {
  adminListOrdersValidator,
  orderIdValidator,
  updateOrderStatusValidator,
} from '../validators/order.validator.js';
import {
  adjustStockValidator,
  adminListProductsValidator,
  createProductValidator,
  inventoryLogsQueryValidator,
  productIdValidator,
  statsQueryValidator,
  updateProductValidator,
} from '../validators/product.validator.js';
import { createShipmentValidator } from '../validators/shipping.validator.js';
import {
  adminListUsersValidator,
  adminUpdateUserRoleValidator,
} from '../validators/user.validator.js';

const router = Router();

router.use(protect, isAdmin);

router.get('/stats', statsQueryValidator, validate, adminController.getStats);
router.get(
  '/inventory-logs',
  inventoryLogsQueryValidator,
  validate,
  adminController.getInventoryLogs,
);
router.post('/uploads', uploadSingleImage('image'), uploadController.uploadImage);

router.get('/users', adminListUsersValidator, validate, userController.adminListUsers);
router.patch(
  '/users/:id/role',
  adminUpdateUserRoleValidator,
  validate,
  userController.adminUpdateUserRole,
);

router.get('/categories', categoryController.listAdminCategories);
router.post('/categories', createCategoryValidator, validate, categoryController.createCategory);
router.get('/categories/:id', categoryIdValidator, validate, categoryController.getAdminCategory);
router.patch(
  '/categories/:id',
  categoryIdValidator,
  updateCategoryValidator,
  validate,
  categoryController.updateCategory,
);
router.delete(
  '/categories/:id',
  categoryIdValidator,
  validate,
  categoryController.deleteCategory,
);

router.get('/products', adminListProductsValidator, validate, productController.listAdminProducts);
router.post('/products', createProductValidator, validate, productController.createProduct);
router.get('/products/:id', productIdValidator, validate, productController.getAdminProduct);
router.patch(
  '/products/:id',
  productIdValidator,
  updateProductValidator,
  validate,
  productController.updateProduct,
);
router.delete(
  '/products/:id',
  productIdValidator,
  validate,
  productController.deleteProduct,
);
router.patch(
  '/products/:id/stock',
  adjustStockValidator,
  validate,
  productController.adjustStock,
);

router.get('/shipping/status', shippingController.getShippingStatus);

router.get('/orders', adminListOrdersValidator, validate, orderController.adminListOrders);
router.get('/orders/:id', orderIdValidator, validate, orderController.adminGetOrder);
router.patch(
  '/orders/:id/status',
  orderIdValidator,
  updateOrderStatusValidator,
  validate,
  orderController.adminUpdateOrderStatus,
);
router.post(
  '/orders/:id/shipment',
  orderIdValidator,
  createShipmentValidator,
  validate,
  shippingController.adminCreateOrderShipment,
);
router.post(
  '/orders/:id/shipment/label',
  orderIdValidator,
  validate,
  shippingController.adminRetryOrderLabel,
);

export default router;
