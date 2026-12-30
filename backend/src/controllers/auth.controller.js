import config from '../config/env.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.js';
import * as authService from '../services/auth.service.js';
import { sendOtp as sendOtpService } from '../services/otp.service.js';
import { serializeUser } from '../services/user.service.js';

export const getAuthConfig = asyncHandler(async (_req, res) => {
  return new ApiResponse(
    200,
    { otpEnabled: config.otp.enabled, otpProvider: config.otp.provider },
    'Auth config fetched successfully.',
  ).send(res);
});

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.registerWithEmail(req.body);
  setAuthCookie(res, token);
  return new ApiResponse(201, { user, token }, 'Account created successfully.').send(res);
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginWithEmail(req.body);
  setAuthCookie(res, token);
  return new ApiResponse(200, { user, token }, 'Signed in successfully.').send(res);
});

export const googleLogin = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginWithGoogle({ idToken: req.body.idToken });
  setAuthCookie(res, token);
  return new ApiResponse(200, { user, token }, 'Signed in with Google successfully.').send(res);
});

export const sendOtp = asyncHandler(async (req, res) => {
  const data = await sendOtpService({ phone: req.body.phone, requestIp: req.ip || '' });
  return new ApiResponse(200, data, 'OTP sent successfully.').send(res);
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginWithPhoneOtp(req.body);
  setAuthCookie(res, token);
  return new ApiResponse(200, { user, token }, 'Phone verified and signed in successfully.').send(
    res,
  );
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  return new ApiResponse(200, null, 'Signed out successfully.').send(res);
});

export const getMe = asyncHandler(async (req, res) => {
  return new ApiResponse(
    200,
    { user: serializeUser(req.user) },
    'Profile fetched successfully.',
  ).send(res);
});

export default {
  getAuthConfig,
  register,
  login,
  googleLogin,
  sendOtp,
  verifyOtp,
  logout,
  getMe,
};
