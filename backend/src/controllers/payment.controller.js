import config from '../config/env.js';
import * as paymentService from '../services/payment.service.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getPaymentConfig = asyncHandler(async (_req, res) => {
  return new ApiResponse(
    200,
    paymentService.getPaymentConfig(),
    'Payment configuration fetched successfully.',
  ).send(res);
});

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  if (!config.razorpay.webhookSecret) {
    throw ApiError.serviceUnavailable('Razorpay webhook is not configured.');
  }

  const signatureHeader = req.headers['x-razorpay-signature'];
  const signature = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const rawBody = req.rawBody;

  if (
    !rawBody ||
    typeof signature !== 'string' ||
    !paymentService.verifyRazorpayWebhookSignature({ rawBody, signature })
  ) {
    throw ApiError.badRequest('Invalid Razorpay webhook signature.');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw ApiError.badRequest('Invalid Razorpay webhook payload.');
  }

  const result = await paymentService.processRazorpayWebhookEvent(event);
  return new ApiResponse(200, result, 'Razorpay webhook processed.').send(res);
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyAndSettlePayment({
    orderId: req.body.orderId,
    userId: req.user._id,
    razorpayOrderId: req.body.razorpayOrderId,
    razorpayPaymentId: req.body.razorpayPaymentId,
    razorpaySignature: req.body.razorpaySignature,
  });

  return new ApiResponse(
    200,
    { order: result.order },
    result.alreadyVerified
      ? 'Payment was already verified.'
      : 'Payment verified successfully.',
  ).send(res);
});

export default { getPaymentConfig, verifyPayment, handleRazorpayWebhook };
