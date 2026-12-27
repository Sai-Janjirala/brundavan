import crypto from 'node:crypto';

import config from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { getRazorpayClient, isRazorpayConfigured } from '../config/razorpay.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import { fromPaise, round2, toPaise } from '../utils/money.js';
import { serializeOrder } from '../utils/serializers.js';
import { deductStockForItems } from './stock.service.js';

function stringifyNotes(notes = {}) {
  return Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, String(value)]));
}

export function getPaymentConfig() {
  const configured = isRazorpayConfigured();
  return {
    configured,
    razorpayEnabled: configured,
    codEnabled: true,
    keyId: configured ? config.razorpay.keyId : '',
    currency: 'INR',
    name: 'Brundavan Fashions',
    description: 'Saree & ethnic wear order',
    shippingFee: config.store.shippingFee,
    freeShippingThreshold: config.store.freeShippingThreshold,
    codFee: config.store.codFee,
  };
}

export function buildCodPaymentData(order) {
  return {
    method: 'COD',
    gateway: null,
    orderId: String(order._id || order.id),
    orderNumber: order.orderNumber,
    amountPaise: toPaise(order.totalAmount),
    totalAmount: round2(order.totalAmount),
    currency: 'INR',
  };
}

export function buildRazorpayCheckout(order) {
  const configured = isRazorpayConfigured();
  return {
    method: 'Razorpay',
    gateway: 'razorpay',
    configured,
    keyId: configured ? config.razorpay.keyId : '',
    razorpayOrderId: order.razorpay?.orderId || '',
    orderId: String(order._id || order.id),
    orderNumber: order.orderNumber,
    amountPaise: toPaise(order.totalAmount),
    totalAmount: round2(order.totalAmount),
    currency: 'INR',
    description: `Brundavan Fashions order ${order.orderNumber}`,
    prefill: {
      name: order.shippingAddress?.fullName || '',
      contact: order.shippingAddress?.phone || '',
    },
  };
}

export async function createRazorpayOrder({ amount, receipt, notes = {} }) {
  if (!isRazorpayConfigured()) {
    throw ApiError.serviceUnavailable(
      'Online payments are not configured yet. Please choose Cash on Delivery.',
    );
  }

  const amountPaise = toPaise(amount);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    throw ApiError.badRequest('Order total must be at least ₹1 to pay online.');
  }

  const client = getRazorpayClient();
  try {
    const gatewayOrder = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: String(receipt || '').slice(0, 40),
      notes: stringifyNotes(notes),
    });
    return {
      id: gatewayOrder.id,
      amount: gatewayOrder.amount,
      currency: gatewayOrder.currency,
      status: gatewayOrder.status,
      receipt: gatewayOrder.receipt,
    };
  } catch (error) {
    console.error(
      '[payment] Razorpay order creation failed:',
      error?.error?.description || error?.message || error,
    );
    throw ApiError.badGateway(
      'Could not start online payment right now. Please try again or choose Cash on Delivery.',
    );
  }
}

export function verifyRazorpaySignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  const secret = config.razorpay.keySecret;
  if (!secret || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return false;

  try {
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const receivedBuffer = Buffer.from(String(razorpaySignature), 'utf8');
    return (
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    );
  } catch {
    return false;
  }
}

export function verifyRazorpayWebhookSignature({ rawBody, signature }) {
  const secret = config.razorpay.webhookSecret;
  if (!secret || !rawBody || !signature) return false;

  try {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuffer = Buffer.from(expected, 'utf8');
    const receivedBuffer = Buffer.from(String(signature).trim(), 'utf8');
    return (
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    );
  } catch {
    return false;
  }
}

export async function refundRazorpayPayment({ paymentId, amount, notes = {}, speed = 'normal' }) {
  if (!isRazorpayConfigured() || !paymentId) {
    return { refunded: false, reason: 'not_configured' };
  }

  const client = getRazorpayClient();
  const params = { speed, notes: stringifyNotes(notes) };
  if (amount !== undefined && amount !== null) params.amount = toPaise(amount);

  try {
    const refund = await client.payments.refund(paymentId, params);
    return {
      refunded: true,
      refundId: refund?.id || '',
      amount: typeof refund?.amount === 'number' ? fromPaise(refund.amount) : round2(amount || 0),
      status: refund?.status || 'processed',
    };
  } catch (error) {
    console.error(
      '[payment] Razorpay refund failed:',
      paymentId,
      error?.error?.description || error?.message || error,
    );
    return {
      refunded: false,
      reason: 'gateway_error',
      message: error?.error?.description || 'Refund could not be processed.',
    };
  }
}

async function resolvePaymentWithoutSettle({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  stockFailure,
}) {
  const current = await Order.findById(orderId);
  if (!current) throw ApiError.notFound('Order not found.');

  if (current.paymentStatus === 'Paid') {
    return { outcome: 'already_paid', order: current };
  }
  if (current.paymentStatus === 'Refunded') {
    return { outcome: 'already_refunded', order: current };
  }

  const wasCancelled = current.orderStatus === 'Cancelled';
  const wasFailed = current.paymentStatus === 'Failed';
  const refund = await refundRazorpayPayment({
    paymentId: razorpayPaymentId,
    amount: current.totalAmount,
    notes: {
      orderNumber: current.orderNumber,
      reason: stockFailure
        ? 'Items out of stock after payment'
        : wasCancelled
          ? 'Order cancelled before payment confirmation'
          : 'Payment received for an unconfirmable order',
    },
  });

  current.razorpay = {
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
  };
  if (razorpaySignature) current.razorpay.signature = razorpaySignature;

  if (refund.refunded) {
    current.paymentStatus = 'Refunded';
    if (!wasCancelled) {
      current.cancelReason = stockFailure
        ? 'Items went out of stock before payment could be confirmed.'
        : 'Payment could not be confirmed for this order.';
      current.applyStatus('Cancelled', {
        changedBy: null,
        note: `Payment auto-refunded (${refund.refundId || 'Razorpay refund'}) ${
          stockFailure
            ? 'because items were out of stock.'
            : 'because the order could not be confirmed.'
        }`,
      });
    } else {
      current.statusHistory.push({
        status: 'Cancelled',
        changedAt: new Date(),
        changedBy: null,
        note: `Late payment auto-refunded (${refund.refundId || 'Razorpay refund'}).`,
      });
    }
    await current.save();
    return {
      outcome: stockFailure ? 'refunded_out_of_stock' : 'refunded_order_cancelled',
      order: current,
    };
  }

  current.paymentStatus = 'Paid';
  if (!current.paidAt) current.paidAt = new Date();
  current.statusHistory.push({
    status: current.orderStatus,
    changedAt: new Date(),
    changedBy: null,
    note: stockFailure
      ? 'Payment received but items were out of stock. Refund pending manual processing.'
      : wasCancelled
        ? 'Payment received after the order was cancelled. Refund pending manual processing.'
        : wasFailed
          ? 'Payment received after the order was marked failed. Refund pending manual processing.'
          : 'Payment received for an unconfirmable order. Refund pending manual processing.',
  });
  await current.save();
  return { outcome: 'refund_pending', order: current };
}

async function handlePaymentWithoutSettle(args) {
  const result = await resolvePaymentWithoutSettle(args);

  if (result.outcome === 'already_paid') {
    return { order: serializeOrder(result.order), alreadyVerified: true };
  }
  if (result.outcome === 'already_refunded') {
    throw new ApiError(409, 'This order was cancelled and the payment has already been refunded.', {
      code: 'ORDER_CANCELLED',
    });
  }
  if (result.outcome === 'refunded_out_of_stock') {
    throw new ApiError(
      409,
      'Payment was received but one or more items went out of stock. Your payment has been refunded and the order was cancelled.',
      { code: 'REFUNDED_OUT_OF_STOCK' },
    );
  }
  if (result.outcome === 'refunded_order_cancelled') {
    throw new ApiError(
      409,
      'This order was already cancelled. The payment has been refunded to your original payment method.',
      { code: 'REFUNDED_ORDER_CANCELLED' },
    );
  }
  throw new ApiError(
    500,
    'Payment was received but the order could not be confirmed. Our team will process a refund shortly — please contact support with your order number.',
    { code: 'REFUND_PENDING' },
  );
}

export async function verifyAndSettlePayment({
  orderId,
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  if (!isRazorpayConfigured()) {
    throw ApiError.serviceUnavailable('Online payments are not configured.');
  }

  const order = await Order.findById(orderId);
  if (!order || String(order.customer) !== String(userId)) {
    throw ApiError.notFound('Order not found.');
  }
  if (order.paymentMethod !== 'Razorpay') {
    throw ApiError.badRequest('This order is not an online payment order.');
  }
  if (
    !verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature })
  ) {
    throw ApiError.badRequest(
      'Payment signature verification failed. If any amount was deducted, it will be reversed automatically.',
    );
  }

  if (order.paymentStatus === 'Paid') {
    if (!order.razorpay?.orderId || order.razorpay.orderId !== razorpayOrderId) {
      throw ApiError.badRequest('The payment details do not match this order.');
    }
    return { order: serializeOrder(order), alreadyVerified: true };
  }
  if (order.paymentStatus === 'Refunded') {
    throw new ApiError(409, 'This order was cancelled and the payment has already been refunded.', {
      code: 'ORDER_CANCELLED',
    });
  }
  if (order.orderStatus === 'Cancelled' || order.paymentStatus === 'Failed') {
    return handlePaymentWithoutSettle({
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      stockFailure: false,
    });
  }
  if (!order.razorpay?.orderId || order.razorpay.orderId !== razorpayOrderId) {
    throw ApiError.badRequest('The payment details do not match this order.');
  }

  try {
    const settled = await runInTransaction(async (session) => {
      const fresh = await Order.findById(orderId).session(session);
      if (!fresh) throw ApiError.notFound('Order not found.');

      if (fresh.paymentStatus === 'Paid') {
        if (!fresh.razorpay?.orderId || fresh.razorpay.orderId !== razorpayOrderId) {
          throw ApiError.badRequest('The payment details do not match this order.');
        }
        return { order: fresh, alreadyVerified: true };
      }
      if (fresh.paymentStatus === 'Refunded') {
        throw new ApiError(409, 'This order was cancelled and the payment has already been refunded.', {
          code: 'ORDER_CANCELLED',
        });
      }
      if (fresh.orderStatus === 'Cancelled' || fresh.paymentStatus === 'Failed') {
        throw new ApiError(409, 'This order was cancelled before the payment could be confirmed.', {
          code: 'ORDER_CANCELLED',
        });
      }
      if (!fresh.razorpay?.orderId || fresh.razorpay.orderId !== razorpayOrderId) {
        throw ApiError.badRequest('The payment details do not match this order.');
      }

      if (!fresh.stockDeducted) {
        await deductStockForItems(
          fresh.items.map((item) => ({
            product: item.product,
            quantity: item.quantity,
            name: item.name,
          })),
          {
            session,
            order: fresh._id,
            actor: fresh.customer,
            type: 'order_placed',
            note: `Payment received for order ${fresh.orderNumber}`,
          },
        );
        fresh.stockDeducted = true;
        fresh.stockDeductedAt = new Date();
      }

      fresh.razorpay = {
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      };
      fresh.paymentStatus = 'Paid';
      if (!fresh.paidAt) fresh.paidAt = new Date();
      fresh.statusHistory.push({
        status: fresh.orderStatus,
        changedAt: new Date(),
        changedBy: null,
        note: 'Payment received via Razorpay.',
      });
      await fresh.save({ session });

      return { order: fresh, alreadyVerified: false };
    });

    return {
      order: serializeOrder(settled.order),
      alreadyVerified: settled.alreadyVerified,
    };
  } catch (error) {
    if (
      error?.code === 'INSUFFICIENT_STOCK' ||
      error?.code === 'PRODUCT_UNAVAILABLE' ||
      error?.code === 'ORDER_CANCELLED'
    ) {
      return handlePaymentWithoutSettle({
        orderId,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        stockFailure: error?.code !== 'ORDER_CANCELLED',
      });
    }
    throw error;
  }
}

async function refundDuplicateWebhookPayment(order, { razorpayPaymentId, amountPaise, event }) {
  const refund = await refundRazorpayPayment({
    paymentId: razorpayPaymentId,
    amount: fromPaise(amountPaise),
    notes: {
      orderNumber: order.orderNumber,
      reason: `Duplicate payment captured via ${event}`,
    },
  });

  if (refund.refunded) {
    order.statusHistory.push({
      status: order.orderStatus,
      changedAt: new Date(),
      changedBy: null,
      note: `Duplicate Razorpay payment ${razorpayPaymentId} auto-refunded (${refund.refundId || 'Razorpay refund'}).`,
    });
    await order.save();
    return { status: 'duplicate_refunded', orderId: String(order._id) };
  }

  console.error(
    `[webhook] Duplicate payment ${razorpayPaymentId} for order ${order.orderNumber} needs manual refund:`,
    refund.reason || refund.message || 'unknown',
  );
  order.statusHistory.push({
    status: order.orderStatus,
    changedAt: new Date(),
    changedBy: null,
    note: `Duplicate Razorpay payment ${razorpayPaymentId} captured; refund pending manual processing.`,
  });
  await order.save();
  return { status: 'duplicate_refund_pending', orderId: String(order._id) };
}

async function handleWebhookRefundOutcome(result, { razorpayPaymentId, amountPaise, event }) {
  if (result.outcome === 'already_paid' || result.outcome === 'already_refunded') {
    if (result.order.razorpay?.paymentId === razorpayPaymentId) {
      return { status: 'already_processed', orderId: String(result.order._id) };
    }
    return refundDuplicateWebhookPayment(result.order, {
      razorpayPaymentId,
      amountPaise,
      event,
    });
  }

  const orderId = String(result.order._id);
  if (result.outcome === 'refund_pending') {
    console.error(
      `[webhook] Order ${result.order.orderNumber} requires manual refund for payment ${razorpayPaymentId}.`,
    );
    return { status: 'refund_pending', orderId };
  }
  return { status: 'auto_refunded', outcome: result.outcome, orderId };
}

async function settleRazorpayWebhookPayment({
  razorpayOrderId,
  razorpayPaymentId,
  amountPaise,
  currency,
  event,
}) {
  if (!isRazorpayConfigured()) {
    throw ApiError.serviceUnavailable('Online payments are not configured.');
  }

  const order = await Order.findOne({ 'razorpay.orderId': razorpayOrderId });
  if (!order) {
    console.warn('[webhook] No local order found for Razorpay order', razorpayOrderId);
    return { status: 'ignored', reason: 'order_not_found' };
  }
  if (order.paymentMethod !== 'Razorpay') {
    console.warn(
      `[webhook] Order ${order.orderNumber} is not an online payment order; ignoring event.`,
    );
    return { status: 'ignored', reason: 'not_razorpay_order', orderId: String(order._id) };
  }
  if (currency !== 'INR') {
    throw ApiError.badRequest('Webhook payment currency does not match this order.');
  }

  const expectedPaise = toPaise(order.totalAmount);
  if (amountPaise !== expectedPaise) {
    console.error(
      `[webhook] Amount mismatch for order ${order.orderNumber}: expected ${expectedPaise} paise, received ${amountPaise}.`,
    );
    throw ApiError.badRequest('Webhook payment amount does not match this order.');
  }

  const refundContext = { razorpayPaymentId, amountPaise, event };

  if (order.paymentStatus === 'Paid') {
    if (order.razorpay?.paymentId === razorpayPaymentId) {
      return { status: 'already_processed', orderId: String(order._id) };
    }
    return refundDuplicateWebhookPayment(order, refundContext);
  }
  if (order.paymentStatus === 'Refunded') {
    if (order.razorpay?.paymentId === razorpayPaymentId) {
      return { status: 'already_processed', orderId: String(order._id) };
    }
    return refundDuplicateWebhookPayment(order, refundContext);
  }
  if (order.orderStatus === 'Cancelled' || order.paymentStatus === 'Failed') {
    const result = await resolvePaymentWithoutSettle({
      orderId: order._id,
      razorpayOrderId,
      razorpayPaymentId,
      stockFailure: false,
    });
    return handleWebhookRefundOutcome(result, refundContext);
  }

  try {
    const settled = await runInTransaction(async (session) => {
      const fresh = await Order.findById(order._id).session(session);
      if (!fresh) throw ApiError.notFound('Order not found.');

      if (fresh.paymentStatus === 'Paid') {
        return { outcome: 'already_paid', order: fresh };
      }
      if (fresh.paymentStatus === 'Refunded') {
        return { outcome: 'already_refunded', order: fresh };
      }
      if (fresh.orderStatus === 'Cancelled' || fresh.paymentStatus === 'Failed') {
        return { outcome: 'cancelled_before_settle', order: fresh };
      }
      if (!fresh.razorpay?.orderId || fresh.razorpay.orderId !== razorpayOrderId) {
        throw ApiError.badRequest('The payment details do not match this order.');
      }

      if (!fresh.stockDeducted) {
        await deductStockForItems(
          fresh.items.map((item) => ({
            product: item.product,
            quantity: item.quantity,
            name: item.name,
          })),
          {
            session,
            order: fresh._id,
            actor: fresh.customer,
            type: 'order_placed',
            note: `Payment received via Razorpay webhook (${event}) for order ${fresh.orderNumber}`,
          },
        );
        fresh.stockDeducted = true;
        fresh.stockDeductedAt = new Date();
      }

      fresh.razorpay.orderId = razorpayOrderId;
      fresh.razorpay.paymentId = razorpayPaymentId;
      fresh.paymentStatus = 'Paid';
      if (!fresh.paidAt) fresh.paidAt = new Date();
      fresh.statusHistory.push({
        status: fresh.orderStatus,
        changedAt: new Date(),
        changedBy: null,
        note: `Payment received via Razorpay webhook (${event}).`,
      });
      await fresh.save({ session });

      return { outcome: 'settled', order: fresh };
    });

    if (settled.outcome === 'settled') {
      return { status: 'settled', orderId: String(settled.order._id) };
    }
    if (settled.outcome === 'already_paid' || settled.outcome === 'already_refunded') {
      if (settled.order.razorpay?.paymentId === razorpayPaymentId) {
        return { status: 'already_processed', orderId: String(settled.order._id) };
      }
      return refundDuplicateWebhookPayment(settled.order, refundContext);
    }
    if (settled.outcome === 'cancelled_before_settle') {
      const result = await resolvePaymentWithoutSettle({
        orderId: settled.order._id,
        razorpayOrderId,
        razorpayPaymentId,
        stockFailure: false,
      });
      return handleWebhookRefundOutcome(result, refundContext);
    }
    throw ApiError.internal('Unexpected Razorpay webhook settlement outcome.');
  } catch (error) {
    if (error?.code === 'INSUFFICIENT_STOCK' || error?.code === 'PRODUCT_UNAVAILABLE') {
      const result = await resolvePaymentWithoutSettle({
        orderId: order._id,
        razorpayOrderId,
        razorpayPaymentId,
        stockFailure: true,
      });
      return handleWebhookRefundOutcome(result, refundContext);
    }
    throw error;
  }
}

export async function processRazorpayWebhookEvent(event) {
  const type = typeof event?.event === 'string' ? event.event : '';
  if (type !== 'payment.captured' && type !== 'order.paid') {
    return { received: true, ignored: true, event: type || 'unknown', reason: 'event_not_handled' };
  }

  const payment = event?.payload?.payment?.entity;
  const gatewayOrder = event?.payload?.order?.entity;

  if (type === 'payment.captured' && payment?.status && payment.status !== 'captured') {
    return { received: true, ignored: true, event: type, reason: 'payment_not_captured' };
  }
  if (type === 'order.paid' && gatewayOrder?.status && gatewayOrder.status !== 'paid') {
    return { received: true, ignored: true, event: type, reason: 'order_not_paid' };
  }

  const razorpayPaymentId = typeof payment?.id === 'string' ? payment.id.trim() : '';
  const orderIdRaw = payment?.order_id || gatewayOrder?.id;
  const razorpayOrderId = typeof orderIdRaw === 'string' ? orderIdRaw.trim() : '';
  const amountRaw = payment?.amount ?? gatewayOrder?.amount_paid ?? gatewayOrder?.amount;
  const amountPaise = Number(amountRaw);
  const currency = String(payment?.currency || gatewayOrder?.currency || '')
    .trim()
    .toUpperCase();

  if (
    !razorpayOrderId ||
    !razorpayPaymentId ||
    !Number.isFinite(amountPaise) ||
    amountPaise <= 0 ||
    !currency
  ) {
    console.warn('[webhook] Ignoring incomplete Razorpay webhook payload:', type);
    return { received: true, ignored: true, event: type, reason: 'incomplete_payload' };
  }

  const result = await settleRazorpayWebhookPayment({
    razorpayOrderId,
    razorpayPaymentId,
    amountPaise,
    currency,
    event: type,
  });
  return {
    received: true,
    event: type,
    ...(result.status === 'ignored' ? { ignored: true } : {}),
    ...result,
  };
}
