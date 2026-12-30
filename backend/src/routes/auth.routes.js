import { Router } from 'express';

import * as authController from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import {
  authLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
} from '../middleware/rateLimit.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  googleLoginValidator,
  loginValidator,
  otpSendValidator,
  otpVerifyValidator,
  registerValidator,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/config', authController.getAuthConfig);
router.post('/register', authLimiter, registerValidator, validate, authController.register);
router.post('/login', authLimiter, loginValidator, validate, authController.login);
router.post('/google', authLimiter, googleLoginValidator, validate, authController.googleLogin);
router.post('/otp/send', otpSendLimiter, otpSendValidator, validate, authController.sendOtp);
router.post('/otp/verify', otpVerifyLimiter, otpVerifyValidator, validate, authController.verifyOtp);
router.post('/logout', authController.logout);
router.get('/me', protect, authController.getMe);

export default router;
