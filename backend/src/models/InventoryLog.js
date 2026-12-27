import mongoose from 'mongoose';

export const INVENTORY_LOG_TYPES = [
  'restock',
  'manual_adjustment',
  'order_placed',
  'order_cancelled',
  'order_returned',
  'order_payment_failed',
];

const inventoryLogSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required'],
    },
    type: {
      type: String,
      required: [true, 'Inventory change type is required'],
      enum: {
        values: INVENTORY_LOG_TYPES,
        message: '{VALUE} is not a valid inventory change type',
      },
    },
    delta: {
      type: Number,
      required: [true, 'Stock delta is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value !== 0,
        message: 'Stock delta must be a non-zero whole number',
      },
    },
    stockBefore: {
      type: Number,
      required: [true, 'Stock before is required'],
      min: [0, 'Stock before cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Stock before must be a whole number',
      },
    },
    stockAfter: {
      type: Number,
      required: [true, 'Stock after is required'],
      min: [0, 'Stock after cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Stock after must be a whole number',
      },
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [300, 'Note cannot exceed 300 characters'],
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

inventoryLogSchema.index({ product: 1, createdAt: -1 });
inventoryLogSchema.index({ order: 1 });
inventoryLogSchema.index({ type: 1, createdAt: -1 });
inventoryLogSchema.index({ createdAt: -1 });

const InventoryLog = mongoose.model('InventoryLog', inventoryLogSchema);

export default InventoryLog;
