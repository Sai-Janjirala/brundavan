import { Router } from 'express';

import * as categoryController from '../controllers/category.controller.js';
import validate from '../middleware/validate.middleware.js';
import { categorySlugValidator } from '../validators/category.validator.js';

const router = Router();

router.get('/', categoryController.listPublicCategories);
router.get('/:slug', categorySlugValidator, validate, categoryController.getPublicCategory);

export default router;
