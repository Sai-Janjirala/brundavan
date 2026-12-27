import * as orderService from '../services/order.service.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

export const createOrder = asyncHandler(async (req, res) => {
  const result = await orderService.placeOrder({
    userId: req.user._id,
    payload: req.body,
    idempotencyKey: req.get('Idempotency-Key'),
  });

  let message;
  if (result.replayed) {
    message = 'This order has already been placed.';
  } else if (result.order.paymentMethod === 'COD') {
    message = 'Order placed successfully. Pay on delivery.';
  } else {
    message = 'Order created. Complete the payment to confirm your order.';
  }

  return new ApiResponse(result.replayed ? 200 : 201, { order: result.order, payment: result.payment }, message).send(res);
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const data = await orderService.listMyOrders(req.user._id, req.query);
  return new ApiResponse(200, data, 'Orders fetched successfully.').send(res);
});

export const getMyOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getMyOrder(req.user._id, req.params.id);
  return new ApiResponse(200, { order }, 'Order fetched successfully.').send(res);
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelMyOrder(req.user._id, req.params.id, req.body);
  const message =
    order.paymentStatus === 'Refunded'
      ? 'Order cancelled successfully. Your refund will be processed shortly.'
      : 'Order cancelled successfully.';
  return new ApiResponse(200, { order }, message).send(res);
});

export const adminListOrders = asyncHandler(async (req, res) => {
  const data = await orderService.listAdminOrders(req.query);
  return new ApiResponse(200, data, 'Orders fetched successfully.').send(res);
});

export const adminGetOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getAdminOrder(req.params.id);
  return new ApiResponse(200, { order }, 'Order fetched successfully.').send(res);
});

export const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus(req.params.id, req.body, req.user._id);
  return new ApiResponse(200, { order }, `Order status updated to ${order.orderStatus}.`).send(res);
});

export default {
  createOrder,
  listMyOrders,
  getMyOrder,
  cancelMyOrder,
  adminListOrders,
  adminGetOrder,
  adminUpdateOrderStatus,
};
