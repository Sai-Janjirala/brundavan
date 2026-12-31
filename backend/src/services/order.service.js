import config from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { round2 } from '../utils/money.js';
import { buildPaginationMeta, getPagination } from '../utils/pagination.js';
import { serializeOrder } from '../utils/serializers.js';
import {
  buildCodPaymentData,
  buildRazorpayCheckout,
  createRazorpayOrder,
} from './payment.service.js';
import { deductStockForItems, restoreStockForItems } from './stock.service.js';

const ADMIN_TRANSITIONS = {
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Cancelled'],
  Delivered: ['Cancelled'],
  Cancelled: [],
};

const ORDER_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  total_desc: { totalAmount: -1, _id: -1 },
  total_asc: { totalAmount: 1, _id: 1 },
};

function conflict(message, code) {
  return new ApiError(409, message, { code });
}

function normalizeIdempotencyKey(raw) {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length < 8 || trimmed.length > 100) {
    throw ApiError.unprocessable('Validation failed.', [
      {
        field: 'idempotencyKey',
        message: 'Idempotency key must be between 8 and 100 characters.',
      },
    ]);
  }
  return trimmed;
}

function dedupeItems(items) {
  const merged = new Map();
  for (const item of items) {
    const productId = String(item.product).trim();
    const quantity = Number(item.quantity);
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }

  for (const [productId, quantity] of merged) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw ApiError.unprocessable('Validation failed.', [
        { field: 'items', message: 'Each item quantity must be a whole number of at least 1.' },
      ]);
    }
    if (quantity > config.store.maxQtyPerItem) {
      throw ApiError.unprocessable('Validation failed.', [
        {
          field: 'items',
          message: `You can order at most ${config.store.maxQtyPerItem} units of a single product.`,
        },
      ]);
    }
    merged.set(productId, quantity);
  }

  return [...merged.entries()].map(([product, quantity]) => ({ product, quantity }));
}

function cleanAddress(address = {}) {
  return {
    fullName: String(address.fullName || '').trim(),
    phone: String(address.phone || '').trim(),
    line1: String(address.line1 || '').trim(),
    line2: typeof address.line2 === 'string' ? address.line2.trim() : '',
    landmark: typeof address.landmark === 'string' ? address.landmark.trim() : '',
    city: String(address.city || '').trim(),
    state: String(address.state || '').trim(),
    pincode: String(address.pincode || '').replace(/[\s-]/g, ''),
  };
}

function calculateTotals(items, paymentMethod) {
  const subtotal = round2(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const shippingFee =
    subtotal >= config.store.freeShippingThreshold ? 0 : round2(config.store.shippingFee);
  const codFee = paymentMethod === 'COD' ? round2(config.store.codFee) : 0;
  const discount = 0;
  const totalAmount = round2(subtotal + shippingFee + codFee - discount);
  return { subtotal, shippingFee, codFee, discount, totalAmount };
}

async function buildOrderItems(mergedItems) {
  const ids = mergedItems.map((item) => item.product);
  const products = await Product.find({ _id: { $in: ids }, isActive: true }).populate(
    'category',
    'name slug',
  );
  const byId = new Map(products.map((product) => [String(product._id), product]));

  const items = [];
  for (const { product: productId, quantity } of mergedItems) {
    const product = byId.get(productId);
    if (!product) {
      throw conflict(
        'One or more items in your cart are no longer available. Please remove them and try again.',
        'PRODUCT_UNAVAILABLE',
      );
    }

    const category =
      product.category &&
      typeof product.category === 'object' &&
      typeof product.category.name === 'string'
        ? product.category
        : null;
    if (!category) {
      throw conflict(`"${product.name}" is no longer available for purchase.`, 'PRODUCT_UNAVAILABLE');
    }

    if (product.stock < quantity) {
      throw conflict(
        product.stock > 0
          ? `Only ${product.stock} unit(s) of "${product.name}" are available.`
          : `"${product.name}" is out of stock.`,
        'INSUFFICIENT_STOCK',
      );
    }

    const price = round2(product.isSaleActive ? product.sellingPrice : product.mrp);
    items.push({
      product: product._id,
      category: category._id,
      categoryName: category.name,
      name: product.name,
      slug: product.slug,
      image: product.coverImageUrl || '',
      sku: product.sku,
      fabric: product.fabric || '',
      color: product.color?.name || '',
      price,
      mrp: product.mrp,
      quantity,
    });
  }

  return items;
}

function buildOrderPayload({
  userId,
  items,
  address,
  paymentMethod,
  customerNote,
  idempotencyKey,
}) {
  const totals = calculateTotals(items, paymentMethod);
  const payload = {
    customer: userId,
    items,
    shippingAddress: cleanAddress(address),
    ...totals,
    paymentMethod,
    paymentStatus: 'Pending',
    orderStatus: 'Placed',
    customerNote: typeof customerNote === 'string' ? customerNote.trim() : '',
  };
  if (idempotencyKey) payload.idempotencyKey = idempotencyKey;
  return payload;
}

async function resumeExistingOrder(existing, paymentMethod) {
  if (existing.paymentMethod !== paymentMethod) {
    throw conflict(
      'This checkout session was already used with a different payment method. Please start a new checkout.',
      'CHECKOUT_CONFLICT',
    );
  }
  if (
    existing.orderStatus === 'Cancelled' ||
    ['Refunded', 'Failed'].includes(existing.paymentStatus)
  ) {
    throw conflict(
      'This checkout session belongs to a cancelled order. Please start a new checkout.',
      'ORDER_CANCELLED',
    );
  }

  if (
    existing.paymentMethod === 'Razorpay' &&
    existing.paymentStatus === 'Pending' &&
    !existing.razorpay?.orderId
  ) {
    const gatewayOrder = await createRazorpayOrder({
      amount: existing.totalAmount,
      receipt: existing.orderNumber,
      notes: { orderId: String(existing._id), orderNumber: existing.orderNumber },
    });
    existing.razorpay = { orderId: gatewayOrder.id };
    await existing.save();
  }

  const populated = await Order.findById(existing._id);
  const payment =
    populated.paymentMethod === 'Razorpay'
      ? buildRazorpayCheckout(populated)
      : buildCodPaymentData(populated);
  return { order: serializeOrder(populated), payment, replayed: true };
}

async function placeCodOrder(orderData) {
  let created;
  try {
    created = await runInTransaction(async (session) => {
      const [order] = await Order.create([orderData], { session });
      await deductStockForItems(
        order.items.map((item) => ({
          product: item.product,
          quantity: item.quantity,
          name: item.name,
        })),
        {
          session,
          order: order._id,
          actor: order.customer,
          type: 'order_placed',
          note: `Stock reserved for COD order ${order.orderNumber}`,
        },
      );
      order.stockDeducted = true;
      order.stockDeductedAt = new Date();
      await order.save({ session });
      return order;
    });
  } catch (error) {
    if (error?.code === 11000 && orderData.idempotencyKey) {
      const existing = await Order.findOne({
        customer: orderData.customer,
        idempotencyKey: orderData.idempotencyKey,
      });
      if (existing) return resumeExistingOrder(existing, 'COD');
    }
    throw error;
  }

  const populated = await Order.findById(created._id);
  return {
    order: serializeOrder(populated),
    payment: buildCodPaymentData(populated),
    replayed: false,
  };
}

async function placeRazorpayOrder(orderData) {
  let order;
  try {
    order = await Order.create(orderData);
  } catch (error) {
    if (error?.code === 11000 && orderData.idempotencyKey) {
      const existing = await Order.findOne({
        customer: orderData.customer,
        idempotencyKey: orderData.idempotencyKey,
      });
      if (existing) return resumeExistingOrder(existing, 'Razorpay');
    }
    throw error;
  }

  try {
    const gatewayOrder = await createRazorpayOrder({
      amount: order.totalAmount,
      receipt: order.orderNumber,
      notes: { orderId: String(order._id), orderNumber: order.orderNumber },
    });
    order.razorpay = { orderId: gatewayOrder.id };
    await order.save();
  } catch (error) {
    try {
      await Order.deleteOne({ _id: order._id, stockDeducted: false });
    } catch (cleanupError) {
      console.error(
        '[orders] Failed to clean up unpaid Razorpay order:',
        order._id,
        cleanupError,
      );
    }
    throw error;
  }

  const populated = await Order.findById(order._id);
  return {
    order: serializeOrder(populated),
    payment: buildRazorpayCheckout(populated),
    replayed: false,
  };
}

export async function placeOrder({ userId, payload, idempotencyKey: headerKey }) {
  const key =
    normalizeIdempotencyKey(headerKey) || normalizeIdempotencyKey(payload.idempotencyKey);
  const paymentMethod = payload.paymentMethod;
  if (paymentMethod === 'COD' && !config.store.codEnabled) {
    throw ApiError.forbidden('Please use online payment for new orders.');
  }
  if (!['Razorpay', 'COD'].includes(paymentMethod)) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'paymentMethod', message: 'Payment method must be either Razorpay or COD.' },
    ]);
  }

  if (key) {
    const existing = await Order.findOne({ customer: userId, idempotencyKey: key });
    if (existing) return resumeExistingOrder(existing, paymentMethod);
  }

  const mergedItems = dedupeItems(payload.items || []);
  if (mergedItems.length === 0) {
    throw ApiError.unprocessable('Validation failed.', [
      { field: 'items', message: 'Order must contain at least one item.' },
    ]);
  }

  const items = await buildOrderItems(mergedItems);
  const orderData = buildOrderPayload({
    userId,
    items,
    address: payload.shippingAddress || {},
    paymentMethod,
    customerNote: payload.customerNote,
    idempotencyKey: key,
  });

  if (paymentMethod === 'COD') {
    return placeCodOrder(orderData);
  }
  return placeRazorpayOrder(orderData);
}

export async function listMyOrders(userId, query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 10, maxLimit: 50 });
  const filter = { customer: userId };
  if (query.status) filter.orderStatus = query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return {
    items: orders.map((order) => serializeOrder(order)),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getMyOrder(userId, orderId) {
  const order = await Order.findById(orderId);
  if (!order || String(order.customer) !== String(userId)) {
    throw ApiError.notFound('Order not found.');
  }
  return serializeOrder(order);
}

export async function cancelMyOrder(userId, orderId, { reason } = {}) {
  if (!config.store.customerCancellation) {
    throw ApiError.forbidden('Customer cancellation is unavailable. Please contact the store.');
  }
  const existing = await Order.findById(orderId);
  if (!existing || String(existing.customer) !== String(userId)) {
    throw ApiError.notFound('Order not found.');
  }

  const cancelled = await runInTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order || String(order.customer) !== String(userId)) {
      throw ApiError.notFound('Order not found.');
    }

    if (order.orderStatus === 'Cancelled') {
      throw conflict('This order has already been cancelled.', 'ORDER_CANCELLED');
    }
    if (!['Placed', 'Packed'].includes(order.orderStatus)) {
      throw conflict(
        'This order can no longer be cancelled. For returns or help, please contact support.',
        'ORDER_NOT_CANCELLABLE',
      );
    }
    if (['Refunded', 'Failed'].includes(order.paymentStatus)) {
      throw conflict('This order can no longer be cancelled.', 'ORDER_NOT_CANCELLABLE');
    }

    const previousStatus = order.orderStatus;
    let stockNote = '';
    if (order.stockDeducted && !order.stockRestoredAt) {
      await restoreStockForItems(
        order.items.map((item) => ({
          product: item.product,
          quantity: item.quantity,
          name: item.name,
        })),
        {
          session,
          order: order._id,
          actor: userId,
          type: ['Shipped', 'Delivered'].includes(previousStatus)
            ? 'order_returned'
            : 'order_cancelled',
          note: `Order ${order.orderNumber} cancelled by customer`,
        },
      );
      order.stockDeducted = false;
      order.stockRestoredAt = new Date();
      stockNote = 'Stock restored.';
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
    order.cancelReason = trimmedReason || 'Cancelled by customer';

    let refundNote = '';
    if (order.paymentStatus === 'Paid') {
      order.paymentStatus = 'Refunded';
      refundNote =
        order.paymentMethod === 'Razorpay'
          ? 'Refund will be processed to the original payment method.'
          : 'Refund will be processed by our team.';
    }

    const noteParts = ['Cancelled by customer.'];
    if (stockNote) noteParts.push(stockNote);
    if (refundNote) noteParts.push(refundNote);

    order.applyStatus('Cancelled', { changedBy: userId, note: noteParts.join(' ') });
    await order.save({ session });
    return order;
  });

  return serializeOrder(cancelled);
}

function parseDateBoundary(value, endOfDay) {
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  }
  return new Date(raw);
}

export async function listAdminOrders(query = {}) {
  const { page, limit, skip } = getPagination(query, { defaultLimit: 20, maxLimit: 100 });
  const filter = {};

  if (query.status) filter.orderStatus = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;

  if (query.dateFrom || query.dateTo) {
    const createdAt = {};
    if (query.dateFrom) {
      const from = parseDateBoundary(query.dateFrom, false);
      if (!Number.isNaN(from.getTime())) createdAt.$gte = from;
    }
    if (query.dateTo) {
      const to = parseDateBoundary(query.dateTo, true);
      if (!Number.isNaN(to.getTime())) createdAt.$lte = to;
    }
    if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;
  }

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'shippingAddress.fullName': regex },
      { 'shippingAddress.phone': regex },
      { 'shippingAddress.city': regex },
    ];
  }

  const sort = ORDER_SORTS[query.sort] || ORDER_SORTS.newest;
  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('customer', 'name email phone'),
    Order.countDocuments(filter),
  ]);

  return {
    items: orders.map((order) => serializeOrder(order, { includeCustomer: true })),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

export async function getAdminOrder(orderId) {
  const order = await Order.findById(orderId).populate('customer', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found.');
  return serializeOrder(order, { includeCustomer: true });
}

export async function updateOrderStatus(orderId, { status, note, tracking } = {}, adminId = null) {
  const updated = await runInTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order) throw ApiError.notFound('Order not found.');

    const current = order.orderStatus;
    if (current === status) {
      throw conflict(`This order is already marked as ${status}.`, 'STATUS_UNCHANGED');
    }
    if (!ADMIN_TRANSITIONS[current]?.includes(status)) {
      throw conflict(
        `Order status cannot be changed from ${current} to ${status}.`,
        'INVALID_STATUS_TRANSITION',
      );
    }
    if (
      ['Packed', 'Shipped', 'Delivered'].includes(status) &&
      order.paymentMethod === 'Razorpay' &&
      order.paymentStatus !== 'Paid'
    ) {
      throw conflict(
        `Online payment for this order is still pending. It must be paid before marking it as ${status}.`,
        'PAYMENT_PENDING',
      );
    }
    if (
      ['Packed', 'Shipped', 'Delivered'].includes(status) &&
      order.paymentMethod === 'Razorpay' &&
      order.paymentStatus === 'Paid' &&
      !order.stockDeducted
    ) {
      throw conflict(
        'Stock for this order was not reserved. Please resolve the stock issue or cancel and refund the order before fulfilling it.',
        'STOCK_NOT_RESERVED',
      );
    }

    const trimmedNote = typeof note === 'string' ? note.trim() : '';
    const wasPaid = order.paymentStatus === 'Paid';
    let stockNote = '';
    let refundNote = '';

    if (status === 'Cancelled') {
      if (order.stockDeducted && !order.stockRestoredAt) {
        await restoreStockForItems(
          order.items.map((item) => ({
            product: item.product,
            quantity: item.quantity,
            name: item.name,
          })),
          {
            session,
            order: order._id,
            actor: adminId || null,
            type: ['Shipped', 'Delivered'].includes(current)
              ? 'order_returned'
              : 'order_cancelled',
            note: `Order ${order.orderNumber} cancelled by admin`,
          },
        );
        order.stockDeducted = false;
        order.stockRestoredAt = new Date();
        stockNote = 'Stock restored.';
      }
      if (!order.cancelReason) {
        order.cancelReason = trimmedNote || `Cancelled by admin (${current})`;
      }
      if (wasPaid) {
        order.paymentStatus = 'Refunded';
        refundNote =
          order.paymentMethod === 'Razorpay'
            ? 'Customer refund pending — process via the Razorpay dashboard.'
            : 'Cash refund to be arranged.';
      }
    }

    if (tracking && typeof tracking === 'object') {
      const currentTracking =
        order.tracking && typeof order.tracking.toObject === 'function'
          ? order.tracking.toObject()
          : order.tracking || {};
      const nextTracking = { ...currentTracking };
      for (const field of ['courier', 'trackingNumber', 'trackingUrl']) {
        if (typeof tracking[field] === 'string' && tracking[field].trim()) {
          nextTracking[field] = tracking[field].trim();
        }
      }
      order.tracking = nextTracking;
    }

    let historyNote;
    if (status === 'Cancelled') {
      const noteParts = [trimmedNote || 'Cancelled by admin.'];
      if (stockNote) noteParts.push(stockNote);
      if (refundNote) noteParts.push(refundNote);
      historyNote = noteParts.join(' ');
    } else {
      historyNote = trimmedNote || `Status updated to ${status} by admin.`;
    }

    if (
      status === 'Delivered' &&
      order.paymentMethod === 'COD' &&
      order.paymentStatus === 'Pending'
    ) {
      historyNote = `${historyNote} Cash on delivery collected.`;
    }

    order.applyStatus(status, { changedBy: adminId || null, note: historyNote });
    await order.save({ session });
    return order;
  });

  const populated = await Order.findById(updated._id).populate('customer', 'name email phone');
  return serializeOrder(populated, { includeCustomer: true });
}
