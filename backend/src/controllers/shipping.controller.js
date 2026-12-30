import {
  getNimbusPostStatus,
  isNimbusPostWebhookConfigured,
  verifyNimbusPostWebhookSignature,
} from '../config/nimbuspost.js';
import * as shippingService from '../services/shipping.service.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getServiceability = asyncHandler(async (req, res) => {
  const data = await shippingService.getServiceability({
    pincode: req.query.pincode,
    weightGrams: req.query.weightGrams,
    lengthCm: req.query.lengthCm,
    widthCm: req.query.widthCm,
    heightCm: req.query.heightCm,
    paymentMethod: req.query.paymentMethod,
    orderAmount: req.query.orderAmount,
    excludeCouriers: req.query.excludeCouriers,
    courierId: req.query.courierId,
  });
  const message = data.serviceable
    ? 'Courier serviceability and rates fetched successfully.'
    : 'This pincode is not serviceable by any courier.';
  return new ApiResponse(200, data, message).send(res);
});

export const trackShipment = asyncHandler(async (req, res) => {
  const tracking = await shippingService.trackShipment(req.params.awb);
  return new ApiResponse(200, { tracking }, 'Shipment tracking fetched successfully.').send(res);
});

export const adminCreateOrderShipment = asyncHandler(async (req, res) => {
  const result = await shippingService.createOrderShipment(req.params.id, req.body || {});
  if (result.dryRun) {
    return new ApiResponse(
      200,
      result,
      'Shipment dry run completed. No NimbusPost shipment was created.',
    ).send(res);
  }
  const message = result.shipment?.labelPending
    ? 'Shipment booked successfully, but the label could not be fetched yet. Retry the label download without re-booking.'
    : 'Shipment created successfully.';
  return new ApiResponse(201, result, message).send(res);
});

export const adminRetryOrderLabel = asyncHandler(async (req, res) => {
  const result = await shippingService.retryOrderShipmentLabel(req.params.id);
  return new ApiResponse(
    200,
    result,
    result.alreadyAvailable
      ? 'Shipment label is already available.'
      : 'Shipment label fetched successfully.',
  ).send(res);
});

function readSignatureHeader(value) {
  const header = Array.isArray(value) ? value[0] : value;
  return typeof header === 'string' ? header.trim() : '';
}

export const handleNimbusPostWebhook = asyncHandler(async (req, res) => {
  if (!isNimbusPostWebhookConfigured()) {
    throw ApiError.serviceUnavailable('NimbusPost webhook is not configured.');
  }

  const signature =
    readSignatureHeader(req.headers['x-nimbus-signature']) ||
    readSignatureHeader(req.headers['x-nimbuspost-signature']);
  const rawBody = req.rawBody;
  if (
    !rawBody ||
    typeof signature !== 'string' ||
    !verifyNimbusPostWebhookSignature({ rawBody, signature })
  ) {
    throw ApiError.badRequest('Invalid NimbusPost webhook signature.');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw ApiError.badRequest('Invalid NimbusPost webhook payload.');
  }

  const result = await shippingService.processNimbusPostWebhook(event);
  return new ApiResponse(200, result, 'NimbusPost webhook processed.').send(res);
});

export const getShippingStatus = asyncHandler(async (_req, res) => {
  const status = getNimbusPostStatus();
  return new ApiResponse(
    200,
    {
      provider: 'NimbusPost',
      ...status,
    },
    'Shipping configuration status fetched successfully.',
  ).send(res);
});

export default {
  getServiceability,
  trackShipment,
  adminCreateOrderShipment,
  adminRetryOrderLabel,
  handleNimbusPostWebhook,
  getShippingStatus,
};
