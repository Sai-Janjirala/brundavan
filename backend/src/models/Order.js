import mongoose from 'mongoose';

import { generateOrderNumber } from '../utils/orderNumber.js';
import { round2 } from '../utils/money.js';
import { INDIAN_PHONE_REGEX, normalizePhone } from '../utils/phone.js';

export const ORDER_STATUSES = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
export const PAYMENT_METHODS = ['Razorpay', 'COD'];
export const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

const PINCODE_REGEX = /^[1-8]\d{5}$/;

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Order item must reference a product'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Order item must reference a category'],
    },
    categoryName: {
      type: String,
      required: [true, 'Order item category name is required'],
      trim: true,
      maxlength: 80,
    },
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    fabric: {
      type: String,
      trim: true,
      default: '',
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Item price is required'],
      min: [0, 'Item price cannot be negative'],
    },
    mrp: {
      type: Number,
      default: null,
      min: [0, 'Item MRP cannot be negative'],
    },
    quantity: {
      type: Number,
      required: [true, 'Item quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Quantity must be a whole number',
      },
    },
    lineTotal: {
      type: Number,
      required: true,
      min: [0, 'Line total cannot be negative'],
      default: 0,
    },
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [INDIAN_PHONE_REGEX, 'Enter a valid 10-digit Indian mobile number'],
    },
    line1: {
      type: String,
      required: [true, 'Address line 1 is required'],
      trim: true,
      maxlength: 150,
    },
    line2: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },
    landmark: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: 60,
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: 60,
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [PINCODE_REGEX, 'Enter a valid 6-digit Indian pincode'],
    },
  },
  { _id: false },
);

const trackingEventSchema = new mongoose.Schema(
  {
    status: { type: String, trim: true, maxlength: 120, default: '' },
    location: { type: String, trim: true, maxlength: 120, default: '' },
    message: { type: String, trim: true, maxlength: 300, default: '' },
    at: { type: Date, default: null },
  },
  { _id: false },
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: '{VALUE} is not a valid order status',
      },
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      immutable: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer is required'],
    },
    items: {
      type: [orderItemSchema],
      required: [true, 'Order must contain at least one item'],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: [true, 'Shipping address is required'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative'],
      default: 0,
    },
    shippingFee: {
      type: Number,
      min: [0, 'Shipping fee cannot be negative'],
      default: 0,
    },
    codFee: {
      type: Number,
      min: [0, 'COD fee cannot be negative'],
      default: 0,
    },
    discount: {
      type: Number,
      min: [0, 'Discount cannot be negative'],
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, 'Order total cannot be negative'],
      default: 0,
    },
    paymentMethod: {
      type: String,
      required: [true, 'Payment method is required'],
      enum: {
        values: PAYMENT_METHODS,
        message: '{VALUE} is not a supported payment method',
      },
    },
    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: '{VALUE} is not a valid payment status',
      },
      default: 'Pending',
    },
    refundStatus: {
      type: String,
      enum: {
        values: ['none', 'partial', 'full'],
        message: '{VALUE} is not a valid refund status',
      },
    },
    refundedAmount: {
      type: Number,
      min: [0, 'Refunded amount cannot be negative'],
    },
    razorpay: {
      orderId: { type: String, trim: true },
      paymentId: { type: String, trim: true },
      signature: { type: String, trim: true, select: false },
    },
    paidAt: {
      type: Date,
      default: null,
    },
    orderStatus: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: '{VALUE} is not a valid order status',
      },
      default: 'Placed',
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    stockDeductedAt: {
      type: Date,
      default: null,
    },
    stockRestoredAt: {
      type: Date,
      default: null,
    },
    courier_name: { type: String, trim: true, maxlength: 80 },
    awb: { type: String, trim: true, maxlength: 80 },
    tracking: {
      provider: { type: String, trim: true, maxlength: 40 },
      courier: { type: String, trim: true, maxlength: 80 },
      courierId: { type: String, trim: true, maxlength: 80 },
      trackingNumber: { type: String, trim: true, maxlength: 80 },
      trackingUrl: { type: String, trim: true, maxlength: 500 },
      awb: { type: String, trim: true, maxlength: 80 },
      labelUrl: { type: String, trim: true, maxlength: 1500 },
      providerOrderId: { type: String, trim: true, maxlength: 120 },
      shipmentStatus: { type: String, trim: true, maxlength: 120 },
      statusCode: { type: String, trim: true, maxlength: 40 },
      lastLocation: { type: String, trim: true, maxlength: 120 },
      lastMessage: { type: String, trim: true, maxlength: 300 },
      events: { type: [trackingEventSchema], default: undefined },
      bookingStatus: {
        type: String,
        trim: true,
        enum: {
          values: ['booking', 'booked'],
          message: '{VALUE} is not a valid shipment booking status',
        },
      },
      bookingLockedAt: { type: Date, default: null },
      labelPending: { type: Boolean, default: false },
      labelError: { type: String, trim: true, maxlength: 300 },
      estimatedDeliveryDate: { type: Date, default: null },
      bookedAt: { type: Date, default: null },
      lastSyncedAt: { type: Date, default: null },
    },
    customerNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    cancelReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 100,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.idempotencyKey;
        if (ret.razorpay) delete ret.razorpay.signature;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, paidAt: -1 });
orderSchema.index({ paymentMethod: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'items.product': 1 });
orderSchema.index({ 'items.category': 1 });
orderSchema.index(
  { 'razorpay.orderId': 1 },
  {
    name: 'order_razorpay_order_id_unique',
    unique: true,
    partialFilterExpression: { 'razorpay.orderId': { $type: 'string' } },
  },
);
orderSchema.index(
  { idempotencyKey: 1 },
  {
    name: 'order_idempotency_key_unique',
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
);
orderSchema.index(
  { 'tracking.awb': 1 },
  {
    name: 'order_tracking_awb_unique',
    unique: true,
    partialFilterExpression: { 'tracking.awb': { $type: 'string' } },
  },
);

orderSchema.virtual('itemCount').get(function itemCount() {
  if (!Array.isArray(this.items)) return 0;
  return this.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
});

orderSchema.virtual('isPaid').get(function isPaid() {
  return this.paymentStatus === 'Paid';
});

orderSchema.virtual('canBeCancelled').get(function canBeCancelled() {
  return (
    ['Placed', 'Packed'].includes(this.orderStatus) &&
    !['Refunded', 'Failed'].includes(this.paymentStatus)
  );
});

orderSchema.pre('validate', function normalizeOrder() {
  if (!this.orderNumber) {
    this.orderNumber = generateOrderNumber();
  }

  if (this.idempotencyKey === '') {
    this.idempotencyKey = undefined;
  }

  if (this.paymentMethod === 'Razorpay') {
    this.codFee = 0;
  }

  if (Array.isArray(this.items)) {
    this.items.forEach((item) => {
      item.lineTotal = round2((item.price || 0) * (item.quantity || 0));
    });
    this.subtotal = round2(this.items.reduce((sum, item) => sum + item.lineTotal, 0));
  }

  const total = round2(
    (this.subtotal || 0) + (this.shippingFee || 0) + (this.codFee || 0) - (this.discount || 0),
  );
  if (total < 0) {
    this.invalidate('totalAmount', 'Order total cannot be negative');
  } else {
    this.totalAmount = total;
  }

  if (this.shippingAddress) {
    if (this.shippingAddress.phone) {
      this.shippingAddress.phone = normalizePhone(this.shippingAddress.phone);
    }
    if (this.shippingAddress.pincode) {
      this.shippingAddress.pincode = String(this.shippingAddress.pincode).replace(/[\s-]/g, '');
    }
  }

  const currentStatus = this.orderStatus || 'Placed';

  if (!Array.isArray(this.statusHistory) || this.statusHistory.length === 0) {
    this.statusHistory = [
      {
        status: currentStatus,
        changedAt: new Date(),
        changedBy: null,
        note: 'Order placed',
      },
    ];
  }

  if (currentStatus === 'Delivered') {
    if (!this.deliveredAt) this.deliveredAt = new Date();
    if (this.paymentMethod === 'COD' && this.paymentStatus === 'Pending') {
      this.paymentStatus = 'Paid';
    }
  }

  if (currentStatus === 'Cancelled' && !this.cancelledAt) {
    this.cancelledAt = new Date();
  }

  if (this.paymentStatus === 'Paid' && !this.paidAt) {
    this.paidAt = new Date();
  }

  if (this.stockDeducted && !this.stockDeductedAt) {
    this.stockDeductedAt = new Date();
  }

  if (
    this.paymentMethod === 'Razorpay' &&
    this.paymentStatus !== 'Paid' &&
    ['Packed', 'Shipped', 'Delivered'].includes(currentStatus)
  ) {
    this.invalidate(
      'orderStatus',
      'Online orders must be paid before they can be packed, shipped, or delivered',
    );
  }
});

orderSchema.methods.applyStatus = function applyStatus(status, { changedBy = null, note = '' } = {}) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new Error(`Invalid order status: ${status}`);
  }
  this.orderStatus = status;
  this.statusHistory.push({
    status,
    changedAt: new Date(),
    changedBy,
    note,
  });
  return this;
};

const Order = mongoose.model('Order', orderSchema);

export default Order;
